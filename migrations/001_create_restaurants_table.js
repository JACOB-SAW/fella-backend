import { db } from "../db.js";

async function createRestaurantsTable() {
  try {
    console.log("Creating restaurants table...");
    await db.query(`
      CREATE TABLE IF NOT EXISTS restaurants (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        latitude DOUBLE PRECISION,
        longitude DOUBLE PRECISION,
        rating NUMERIC(2,1) DEFAULT 0,
        total_reviews INT DEFAULT 0,
        popularity_score INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);
    console.log("✓ restaurants table created successfully");
  } catch (error) {
    console.error("Error creating restaurants table:", error.message);
  }
}

createRestaurantsTable();
