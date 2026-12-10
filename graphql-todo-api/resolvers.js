import pool from './config/db.js';
import { v4 as uuidv4 } from 'uuid';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isTransientDbLockError = (err) =>
  err?.code === 'ER_LOCK_WAIT_TIMEOUT' ||
  err?.errno === 1205 ||
  err?.code === 'ER_LOCK_DEADLOCK' ||
  err?.errno === 1213;

async function queryWithLockRetry(
  sql,
  params = [],
  actionLabel = 'query',
  { maxRetries = 5, baseDelayMs = 1000, maxDelayMs = 8000 } = {}
) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await pool.query(sql, params);
    } catch (dbErr) {
      if (isTransientDbLockError(dbErr) && attempt < maxRetries) {
        const jitterMs = Math.floor(Math.random() * 250);
        const delayMs = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt) + jitterMs;
        console.warn(
          `Transient lock/deadlock on ${actionLabel} (attempt ${attempt + 1}/${maxRetries}), retrying in ${delayMs}ms...`
        );
        await sleep(delayMs);
        continue;
      }
      throw dbErr;
    }
  }
}

const mapTodoRow = (row) => ({
  id: row.id,
  title: row.title,
  description: row.description ?? null,
  state: row.state,
  dueDate: row.dueDate ?? row.duedate ?? null,
  createdAt: row.createdAt ?? row.createdat ?? null,
  updatedAt: row.updatedAt ?? row.updatedat ?? null,
});

export const resolvers = {
  Query: {
    todos: async (_, { state }) => {
      let query = 'SELECT * FROM todoitems';
      const params = [];
      if (state) {
        query += ' WHERE state = ?';
        params.push(state);
      }
      const rows = await queryWithLockRetry(query, params, 'todos', {
        maxRetries: 3,
        baseDelayMs: 500,
        maxDelayMs: 3000,
      });
      return Array.isArray(rows) ? rows.map(mapTodoRow) : [];
    },
    todo: async (_, { id }) => {
      if (!id) return null;
      const rows = await queryWithLockRetry(
        'SELECT * FROM todoitems WHERE id = ?',
        [id],
        'todo',
        { maxRetries: 3, baseDelayMs: 500, maxDelayMs: 3000 }
      );
      if (!rows || rows.length === 0) return null;
      return mapTodoRow(rows[0]);
    },
  },
  Mutation: {
    createTodo: async (_, { input = {} }) => {
      const id = uuidv4();
      const { title, description = null, state = 'todo', dueDate = null } = input;
      const nowIso = new Date().toISOString();

      try {
        await queryWithLockRetry(
          'INSERT INTO todoitems (id, title, description, state, duedate, createdat, updatedat) VALUES (?, ?, ?, ?, ?, NOW(), NOW())',
          [id, title, description, state, dueDate],
          'createTodo'
        );

        return {
          id,
          title,
          description,
          state,
          dueDate,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      } catch (dbErr) {
        console.error('SQL INSERT ERROR:', dbErr);
        throw new Error(`Database insert failed: ${dbErr.message}`);
      }
    },
    updateTodo: async (_, { id, input = {} }) => {
      const { title, description, state, dueDate } = input;
      const fields = [];
      const params = [];

      if (title !== undefined) {
        fields.push('title = ?');
        params.push(title);
      }
      if (description !== undefined) {
        fields.push('description = ?');
        params.push(description);
      }
      if (state !== undefined) {
        fields.push('state = ?');
        params.push(state);
      }
      if (dueDate !== undefined) {
        fields.push('duedate = ?');
        params.push(dueDate);
      }

      if (fields.length === 0) {
        throw new Error('No fields provided for update.');
      }

      fields.push('updatedat = NOW()');
      params.push(id);

      try {
        await queryWithLockRetry(
          `UPDATE todoitems SET ${fields.join(', ')} WHERE id = ?`,
          params,
          'updateTodo'
        );
      } catch (dbErr) {
        console.error('SQL UPDATE ERROR:', dbErr);
        throw new Error(`Database update failed: ${dbErr.message}`);
      }

      try {
        const rows = await queryWithLockRetry(
          'SELECT * FROM todoitems WHERE id = ?',
          [id],
          'updateTodo.fetch',
          { maxRetries: 3, baseDelayMs: 500, maxDelayMs: 3000 }
        );
        if (rows && rows.length > 0) {
          return mapTodoRow(rows[0]);
        }
      } catch (selectErr) {
        console.warn('Post-update SELECT fell back to input values:', selectErr.message);
      }

      return {
        id,
        title: title ?? null,
        description: description ?? null,
        state: state ?? 'todo',
        dueDate: dueDate ?? null,
        createdAt: null,
        updatedAt: new Date().toISOString(),
      };
    },
    deleteTodo: async (_, { id }) => {
      try {
        const res = await queryWithLockRetry(
          'DELETE FROM todoitems WHERE id = ?',
          [id],
          'deleteTodo'
        );
        return Boolean(res?.affectedRows > 0);
      } catch (dbErr) {
        console.error('SQL DELETE ERROR:', dbErr);
        throw new Error(`Database delete failed: ${dbErr.message}`);
      }
    },
  },
};

export default resolvers;