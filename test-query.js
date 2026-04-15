import { db } from "./db.js";

async function test() {
  try {
    const result = await db.query("SELECT NOW()");
    console.log("DB connected successfully:");
    console.log(result.rows || result);
  } catch (err) {
    console.error("DB error:", err);
  }
}

test();
