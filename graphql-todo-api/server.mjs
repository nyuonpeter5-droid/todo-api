import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import mariadb from 'mariadb';
import dotenv from 'dotenv';
import typeDefs from './schema.js';
import resolvers from './resolvers.js';

dotenv.config();

// Create the MariaDB connection pool using port 3306 for the database
const pool = mariadb.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: 3306,
  connectionLimit: 5
});

async function startServer() {
  const server = new ApolloServer({
    typeDefs,
    resolvers,
  });

  // Correctly pass listen and context inside a single options object
  const { url } = await startStandaloneServer(server, {
    listen: { port: parseInt(process.env.PORT, 10) || 4000 },
    context: async ({ req }) => {
      return {
        db: pool,
        token: req.headers.authorization || ''
      };
    },
  });

  console.log(`🚀 Server ready at: ${url}`);
}

startServer().catch(err => {
  console.error("Failed to start server:", err);
});
