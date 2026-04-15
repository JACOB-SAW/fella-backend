// controllers/adminController.js
import { db } from "../db.js";

// Delete a post
export const deletePost = async (req, res) => {
  try {
    const { postId } = req.params;

    const result = await db.query(
      "SELECT id FROM posts WHERE id = $1",
      [postId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Post not found" });
    }

    await db.query("DELETE FROM posts WHERE id = $1", [postId]);

    res.json({ success: true, message: "Post deleted by admin" });
  } catch (err) {
    console.error("Delete post error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Delete a comment
export const deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;

    const result = await db.query(
      "SELECT id FROM comments WHERE id = $1",
      [commentId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Comment not found" });
    }

    await db.query("DELETE FROM comments WHERE id = $1", [commentId]);

    res.json({ success: true, message: "Comment deleted by admin" });
  } catch (err) {
    console.error("Delete comment error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Delete a restaurant
export const deleteRestaurant = async (req, res) => {
  try {
    const { restaurantId } = req.params;

    const result = await db.query(
      "SELECT id FROM restaurants WHERE id = $1",
      [restaurantId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Restaurant not found" });
    }

    await db.query("DELETE FROM restaurants WHERE id = $1", [restaurantId]);

    res.json({ success: true, message: "Restaurant deleted by admin" });
  } catch (err) {
    console.error("Delete restaurant error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Delete a user
export const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;

    const result = await db.query(
      "SELECT id FROM users WHERE id = $1",
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    await db.query("DELETE FROM users WHERE id = $1", [userId]);

    res.json({ success: true, message: "User deleted by admin" });
  } catch (err) {
    console.error("Delete user error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Ban a user
export const banUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { reason } = req.body;

    const result = await db.query(
      "SELECT id, is_banned FROM users WHERE id = $1",
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    if (result.rows[0].is_banned) {
      return res.status(400).json({ message: "User is already banned" });
    }

    await db.query(
      "UPDATE users SET is_banned = TRUE, ban_reason = $1 WHERE id = $2",
      [reason || null, userId]
    );

    res.json({ success: true, message: "User banned by admin" });
  } catch (err) {
    console.error("Ban user error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Unban a user
export const unbanUser = async (req, res) => {
  try {
    const { userId } = req.params;

    const result = await db.query(
      "SELECT id, is_banned FROM users WHERE id = $1",
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!result.rows[0].is_banned) {
      return res.status(400).json({ message: "User is not banned" });
    }

    await db.query(
      "UPDATE users SET is_banned = FALSE, ban_reason = NULL WHERE id = $1",
      [userId]
    );

    res.json({ success: true, message: "User unbanned by admin" });
  } catch (err) {
    console.error("Unban user error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};
