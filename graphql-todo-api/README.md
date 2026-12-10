# GraphQL Todo API (Exercise 8)

A GraphQL server built with Apollo Server 5 and MariaDB (`RestAPI` database, `todoitems` table) on `maria.northeurope.cloudapp.azure.com`.

## Setup and Running

1. Install dependencies:
npm install
2. Verify `.env` contains your MariaDB connection settings (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `PORT` if needed).
3. Start the server:
npm start
Open Apollo Sandbox at `http://localhost:4000/`.

## Schema and Operations

- Types: `Todo`, `TodoState` (`todo`, `doing`, `done`), `CreateTodoInput`, `UpdateTodoInput`
- Queries:
- `todos(state: TodoState): [Todo!]!` - List all todos or filter by `state`.
- `todo(id: ID!): Todo` - Fetch one todo by `id`.
- Mutations:
- `createTodo(input: CreateTodoInput!): Todo!` - Create a new todo item.
- `updateTodo(id: ID!, input: UpdateTodoInput!): Todo!` - Update an existing todo item.
- `deleteTodo(id: ID!): Boolean!` - Delete a todo item by `id`.

## Example Operations

Query all todos:
query {
todos {
id
title
description
state
dueDate
createdAt
updatedAt
}
}

Create a todo:
mutation {
createTodo(input: { title: "Finish Exercise 8", state: todo }) {
id
title
state
createdAt
}
}

Update a todo:
mutation {
updateTodo(id: "c56d631e-2b0d-418a-a19c-13bf66606511", input: { state: todo }) {
id
title
state
updatedAt
}
}

Delete a todo:
mutation {
deleteTodo(id: "YOUR_TEST_TODO_ID")
}
