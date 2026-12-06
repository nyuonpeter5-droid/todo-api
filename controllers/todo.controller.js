const { v4: uuidv4 } = require('uuid');

// In-memory data store (or MariaDB pool query handler)
let todos = [
  {
    id: uuidv4(),
    title: "Study REST APIs",
    description: "Read a dissertation by Roy Fielding",
    state: "todo",
    createdAt: Date.now(),
    updatedAt: Date.now()
  }
];

const isValidState = (state) => ['todo', 'doing', 'done'].includes(state);

function toCsv(items) {
  const headers = ["id", "title", "description", "state", "createdAt", "updatedAt"];
  const rows = items.map(item => [
    item.id,
    `"${(item.title || '').replace(/"/g, '""')}"`,
    `"${(item.description || '').replace(/"/g, '""')}"`,
    item.state,
    item.createdAt,
    item.updatedAt
  ]);
  return [headers.join(","), ...rows.map(row => row.join(","))].join("\n");
}

const getTodos = (req, res) => {
  const { state } = req.query;
  let filteredTodos = todos;

  if (state) {
    if (!isValidState(state)) {
      return res.status(400).json({ error: "Bad Request", message: "Invalid state filter." });
    }
    filteredTodos = todos.filter(item => item.state === state);
  }

  const format = req.accepts(['json', 'text/csv']);
  if (format === 'text/csv') {
    res.setHeader('Content-Type', 'text/csv');
    return res.send(toCsv(filteredTodos));
  }

  res.json(filteredTodos);
};

const getTodoById = (req, res) => {
  const todo = todos.find(item => item.id === req.params.id);
  if (!todo) return res.status(404).json({ error: "Not Found" });
  res.json(todo);
};

const createTodo = (req, res) => {
  const { title, description, state } = req.body;
  if (!title || typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: "Bad Request", message: "Title is required." });
  }

  const todoState = state || 'todo';
  if (!isValidState(todoState)) return res.status(400).json({ error: "Invalid state" });

  const now = Date.now();
  const newTodo = {
    id: uuidv4(),
    title: title.trim(),
    description: description ? description.trim() : "",
    state: todoState,
    createdAt: now,
    updatedAt: now
  };
  todos.push(newTodo);
  res.status(201).json(newTodo);
};

const updateTodo = (req, res) => {
  const index = todos.findIndex(item => item.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: "Not Found" });

  const { title, description, state } = req.body;
  if (title !== undefined) todos[index].title = title.trim();
  if (state !== undefined) {
    if (!isValidState(state)) return res.status(400).json({ error: "Invalid state" });
    todos[index].state = state;
  }
  if (description !== undefined) todos[index].description = description.trim();
  todos[index].updatedAt = Date.now();

  res.json(todos[index]);
};

const deleteTodo = (req, res) => {
  const index = todos.findIndex(item => item.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: "Not Found" });

  const deletedItem = todos.splice(index, 1)[0];
  res.json({ message: "Deleted successfully", deletedItem });
};

module.exports = {
  getTodos,
  getTodoById,
  createTodo,
  updateTodo,
  deleteTodo,
  todos,
  isValidState,
  toCsv
};