export const typeDefs = `
  enum TodoState {
    todo
    doing
    done
  }

  type Todo {
    id: ID!
    title: String!
    description: String
    state: TodoState!
    dueDate: String
    createdAt: String!
    updatedAt: String!
  }

  input CreateTodoInput {
    title: String!
    description: String
    state: TodoState
    dueDate: String
  }

  input UpdateTodoInput {
    title: String
    description: String
    state: TodoState
    dueDate: String
  }

  type Query {
    todos(state: TodoState): [Todo!]!
    todo(id: ID!): Todo
  }

  type Mutation {
    createTodo(input: CreateTodoInput!): Todo!
    updateTodo(id: ID!, input: UpdateTodoInput!): Todo!
    deleteTodo(id: ID!): Boolean!
  }
`;

export default typeDefs;
