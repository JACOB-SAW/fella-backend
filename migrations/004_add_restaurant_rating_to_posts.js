import { db } from "../db.js";

async function addRestaurantRatingToPostsTable() {
  try {
    console.log("Adding restaurant_rating column to posts table...");
    await db.query(`
      ALTER TABLE posts 
      ADD COLUMN IF NOT EXISTS restaurant_rating NUMERIC(2,1)
    `);
    console.log("✓ restaurant_rating column added successfully");
  } catch (error) {
    console.error("Error adding restaurant_rating column:", error.message);
  }
}

addRestaurantRatingToPostsTable();
