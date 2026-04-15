import { db } from "../db.js";

async function addRestaurantIdToPostsTable() {
  try {
    console.log("Adding restaurant_id column to posts table...");
    await db.query(`
      ALTER TABLE posts 
      ADD COLUMN IF NOT EXISTS restaurant_id INT,
      ADD CONSTRAINT fk_restaurant
        FOREIGN KEY (restaurant_id) 
        REFERENCES restaurants(id) 
        ON DELETE SET NULL
    `);
    console.log("✓ restaurant_id column added successfully");
  } catch (error) {
    console.error("Error adding restaurant_id column:", error.message);
  }
}

addRestaurantIdToPostsTable();
