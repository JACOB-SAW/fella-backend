import { db } from "../db.js";

const checkBlocked = async (userA, userB) => {
  const result = await db.query(
    `SELECT 1 FROM blocks
     WHERE (blocker_id = $1 AND blocked_id = $2)
        OR (blocker_id = $2 AND blocked_id = $1)
     LIMIT 1`,
    [userA, userB]
  );

  return result.rowCount > 0; // true = blocked
};

export default checkBlocked;
