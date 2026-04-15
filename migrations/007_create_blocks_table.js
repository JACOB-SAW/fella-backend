import { db } from "../db.js";

async function createBlocksTable() {
  try {
    console.log("Creating blocks table...");
    await db.query(`
      CREATE TABLE IF NOT EXISTS blocks (
        blocker_id INT NOT NULL,
        blocked_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        PRIMARY KEY (blocker_id, blocked_id),
        FOREIGN KEY (blocker_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (blocked_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
    console.log("✓ blocks table created successfully");
  } catch (error) {
    console.error("Error creating blocks table:", error.message);
  }
}

createBlocksTable();
