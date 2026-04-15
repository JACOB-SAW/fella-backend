import { db } from "../db.js";

async function addFellaDurationConstraint() {
  try {
    console.log("Adding fella_posts duration constraint...");
    await db.query(`
      ALTER TABLE fella_posts
      ADD CONSTRAINT max_fella_duration CHECK (duration_minutes <= 720)
    `);
    console.log("✓ duration constraint added successfully");
  } catch (error) {
    console.error("Error adding duration constraint:", error.message);
  }
}

addFellaDurationConstraint();
