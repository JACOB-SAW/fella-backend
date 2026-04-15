import { db } from "../db.js";
import { incrementRestaurantPopularity } from "./restaurantController.js";

export const savePost = async (req, res) => {
  const userId = req.user.id;
  const { post_id } = req.body;

  try {
    // Check if already saved
    const existing = await db.query(
      "SELECT * FROM saved_posts WHERE user_id = $1 AND post_id = $2",
      [userId, post_id]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: "Post already saved" });
    }

    await db.query(
      "INSERT INTO saved_posts (user_id, post_id) VALUES ($1, $2)",
      [userId, post_id]
    );

    // Get post to find restaurant_id and increment popularity
    const post = await db.query(
      "SELECT restaurant_id FROM posts WHERE id = $1",
      [post_id]
    );

    if (post.rows.length > 0 && post.rows[0].restaurant_id) {
      await incrementRestaurantPopularity(post.rows[0].restaurant_id);
    }

    res.json({
      success: true,
      message: "Post saved successfully",
      data: null
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save post" });
  }
};

export const unsavePost = async (req, res) => {
  const userId = req.user.id;
  const { post_id } = req.body;

  try {
    await db.query(
      "DELETE FROM saved_posts WHERE user_id = $1 AND post_id = $2",
      [userId, post_id]
    );

    res.json({
      success: true,
      message: "Post unsaved successfully",
      data: null
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to unsave post" });
  }
};

export const getSavedPosts = async (req, res) => {
  const userId = req.user.id;

  try {
    const result = await db.query(
      `SELECT posts.*
       FROM saved_posts
       JOIN posts ON saved_posts.post_id = posts.id
       WHERE saved_posts.user_id = $1
       ORDER BY saved_posts.created_at DESC`,
      [userId]
    );

    res.json({
      success: true,
      message: "Saved posts loaded",
      data: result.rows
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load saved posts" });
  }
};