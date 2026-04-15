import { db } from "../db.js";

async function createUserBlocksTable() {
  try {
    console.log("Creating user_blocks table...");
    await db.query(`
      CREATE TABLE IF NOT EXISTS user_blocks (
        blocker_id INT NOT NULL,
        blocked_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        PRIMARY KEY (blocker_id, blocked_id),
        FOREIGN KEY (blocker_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (blocked_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
    console.log("✓ user_blocks table created successfully");
  } catch (error) {
    console.error("Error creating user_blocks table:", error.message);
  }
}

createUserBlocksTable();
