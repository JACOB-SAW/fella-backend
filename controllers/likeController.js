import { db } from "../db.js";
import checkBlocked from "../utils/checkBlocked.js";
import { incrementRestaurantPopularity } from "./restaurantController.js";

export const likePost = async (req, res) => {
  const userId = req.user.id;
  const { post_id } = req.body;

  try {
    const postOwnerResult = await db.query(
      "SELECT user_id FROM posts WHERE id = $1",
      [post_id]
    );

    if (postOwnerResult.rows.length === 0) {
      return res.status(404).json({ error: "Post not found" });
    }

    const postOwnerId = postOwnerResult.rows[0].user_id;

    if (await checkBlocked(userId, postOwnerId)) {
      return res.status(403).json({
        success: false,
        message: "You cannot interact with this user."
      });
    }

    // Check if already liked
    const existing = await db.query(
      "SELECT * FROM likes WHERE user_id = $1 AND post_id = $2",
      [userId, post_id]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: "Already liked" });
    }

    await db.query(
      "INSERT INTO likes (user_id, post_id) VALUES ($1, $2)",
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
      message: "Post liked",
      data: null
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to like post" });
  }
};

export const unlikePost = async (req, res) => {
  const userId = req.user.id;
  const { post_id } = req.body;

  try {
    await db.query(
      "DELETE FROM likes WHERE user_id = $1 AND post_id = $2",
      [userId, post_id]
    );

    res.json({
      success: true,
      message: "Post unliked",
      data: null
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to unlike post" });
  }
};

export const getLikes = async (req, res) => {
  const postId = req.params.id;

  try {
    const result = await db.query(
      "SELECT COUNT(*) FROM likes WHERE post_id = $1",
      [postId]
    );

    res.json({
      success: true,
      message: "Like count retrieved",
      data: {
        post_id: postId,
        likes: parseInt(result.rows[0].count)
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to get likes" });
  }
};

export const userLiked = async (req, res) => {
  const userId = req.user.id;
  const postId = req.params.id;

  try {
    const result = await db.query(
      "SELECT * FROM likes WHERE user_id = $1 AND post_id = $2",
      [userId, postId]
    );

    res.json({
      success: true,
      message: "Like status retrieved",
      data: {
        liked: result.rows.length > 0
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to check like status" });
  }
};

export const getUserLikedPosts = async (req, res) => {
  const userId = req.user.id;

  try {
    const result = await db.query(
      `
      SELECT 
        p.id AS post_id,
        p.user_id AS author_id,
        u.username AS author_username,
        u.profile_pic,
        p.caption,
        p.restaurant,
        p.created_at,
        (
          SELECT json_agg(
            json_build_object(
              'url', pm.media_url,
              'type', pm.media_type,
              'order', pm.media_order
            ) ORDER BY pm.media_order
          )
          FROM post_media pm
          WHERE pm.post_id = p.id
        ) AS media,
        l.created_at AS liked_at,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS like_count,
        EXISTS (
          SELECT 1 FROM likes 
          WHERE post_id = p.id AND user_id = $1
        ) AS liked_by_user
      FROM likes l
      JOIN posts p ON p.id = l.post_id
      JOIN users u ON u.id = p.user_id
      WHERE l.user_id = $1
      ORDER BY l.created_at DESC
      `,
      [userId]
    );

    res.json({
      success: true,
      message: "Liked posts retrieved",
      data: result.rows
    });

  } catch (err) {
    console.error("Get Liked Posts Error:", err);
    res.status(500).json({ success: false, error: "Failed to get liked posts" });
  }
};