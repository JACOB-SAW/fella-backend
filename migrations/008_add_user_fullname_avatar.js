import { db } from "../db.js";

async function addUserFullNameAvatar() {
  try {
    console.log("Adding full_name and avatar columns to users table...");
    await db.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS full_name TEXT,
      ADD COLUMN IF NOT EXISTS avatar TEXT
    `);
    console.log("✓ full_name and avatar columns added successfully");
  } catch (error) {
    console.error("Error adding full_name and avatar columns:", error.message);
  }
}

addUserFullNameAvatar();
