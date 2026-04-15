import { db } from "../db.js";

async function addAddressToRestaurantsTable() {
  try {
    console.log("Adding address column to restaurants table...");
    await db.query(`
      ALTER TABLE restaurants 
      ADD COLUMN IF NOT EXISTS address TEXT
    `);
    console.log("✓ address column added successfully");
  } catch (error) {
    console.error("Error adding address column:", error.message);
  }
}

addAddressToRestaurantsTable();
