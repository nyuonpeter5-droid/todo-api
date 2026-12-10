import pool from './config/db.js';

async function checkTable() {
  try {
    const rows = await pool.query("DESCRIBE todoitems;");
    console.log("Table structure for todoitems:");
    console.table(rows);
    process.exit(0);
  } catch (err) {
    console.error("Error describing table:", err);
    process.exit(1);
  }
}

checkTable();