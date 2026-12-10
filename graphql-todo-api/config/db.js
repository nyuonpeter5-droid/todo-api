import mariadb from 'mariadb';
import dotenv from 'dotenv';

dotenv.config();

const pool = mariadb.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  connectionLimit: 5
});

// Test the connection immediately on startup
pool.getConnection()
  .then(conn => {
    console.log("✅ Successfully connected to remote MariaDB database:", process.env.DB_HOST);
    conn.release();
  })
  .catch(err => {
    console.error("❌ Failed to connect to remote MariaDB database:", err);
  });

export default pool;