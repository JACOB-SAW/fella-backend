import { db } from "../db.js";
import checkBlocked from "../utils/checkBlocked.js";

export const getUserProfile = async (req, res) => {
  const targetUserId = parseInt(req.params.userId, 10);
  const requesterId = req.user.id;

  try {
    // Admins bypass all privacy checks
    if (req.user.role === 'admin') {
      // Get user info
      const userResult = await db.query(
        "SELECT id, email, username, created_at FROM users WHERE id = $1",
        [targetUserId]
      );

      if (userResult.rows.length === 0) {
        return res.status(404).json({ error: "User not found" });
      }

      const user = userResult.rows[0];

      // Get user's posts
      const postsResult = await db.query(
        "SELECT * FROM posts WHERE user_id = $1 ORDER BY created_at DESC",
        [targetUserId]
      );

      return res.json({
        success: true,
        message: "Profile loaded (admin view)",
        data: {
          user,
          posts: postsResult.rows
        }
      });
    }

    const isBlocked = await checkBlocked(requesterId, targetUserId);

    if (isBlocked) {
      return res.status(403).json({
        success: false,
        message: "You cannot view this profile."
      });
    }

    // Get user info
    const userResult = await db.query(
      "SELECT id, email, username, created_at FROM users WHERE id = $1",
      [targetUserId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = userResult.rows[0];

    // Get user's posts
    const postsResult = await db.query(
      "SELECT * FROM posts WHERE user_id = $1 ORDER BY created_at DESC",
      [targetUserId]
    );

    res.json({
      success: true,
      message: "Profile loaded",
      data: {
        user,
        posts: postsResult.rows
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load profile" });
  }
};