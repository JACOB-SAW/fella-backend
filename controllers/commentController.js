import { db } from "../db.js";
import { incrementRestaurantPopularity } from "./restaurantController.js";
import checkBlocked from "../utils/checkBlocked.js";

// ---------------------- ADD COMMENT ----------------------
export const addComment = async (req, res) => {
  const userId = req.user.id;
  const { post_id, comment, parent_id, media_url } = req.body;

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
        message: "You cannot comment on this user's post."
      });
    }

    const result = await db.query(
      `INSERT INTO comments (post_id, user_id, comment, parent_id, media_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [post_id, userId, comment, parent_id || null, media_url || null]
    );

    // Get post to find restaurant_id and increment popularity
    const post = await db.query(
      "SELECT restaurant_id FROM posts WHERE id = $1",
      [post_id]
    );

    if (post.rows.length > 0 && post.rows[0].restaurant_id) {
      await incrementRestaurantPopularity(post.rows[0].restaurant_id);
    }

    // Create notification for post owner if not commenting on own post
    if (userId !== postOwnerId) {
      await db.query(
        `
        INSERT INTO notifications (user_id, type, post_id, from_user_id)
        VALUES ($1, 'comment', $2, $3)
        `,
        [postOwnerId, post_id, userId]
      );
    }

    res.json({
      success: true,
      message: "Comment added",
      data: result.rows[0]
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add comment" });
  }
};

// ---------------------- DELETE COMMENT ----------------------
export const deleteComment = async (req, res) => {
  const userId = req.user.id;
  const commentId = req.params.id;

  try {
    const check = await db.query(
      "SELECT * FROM comments WHERE id = $1 AND user_id = $2",
      [commentId, userId]
    );

    if (check.rows.length === 0) {
      return res.status(403).json({ error: "Not allowed to delete this comment" });
    }

    await db.query("DELETE FROM comments WHERE id = $1", [commentId]);

    res.json({
      success: true,
      message: "Comment deleted",
      data: null
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete comment" });
  }
};

// ---------------------- REACT TO COMMENT ----------------------
export const reactToComment = async (req, res) => {
  const userId = req.user.id;
  const { comment_id, reaction } = req.body; // 'like', 'dislike', or 'remove'

  try {
    if (reaction === "remove") {
      await db.query(
        "DELETE FROM comment_reactions WHERE user_id = $1 AND comment_id = $2",
        [userId, comment_id]
      );
    res.json({
      success: true,
      message: "Reaction removed",
      data: null
    });
    }

    const existing = await db.query(
      "SELECT * FROM comment_reactions WHERE user_id = $1 AND comment_id = $2",
      [userId, comment_id]
    );

    if (existing.rows.length > 0) {
      await db.query(
        "UPDATE comment_reactions SET reaction = $1 WHERE user_id = $2 AND comment_id = $3",
        [reaction, userId, comment_id]
      );
    } else {
      await db.query(
        "INSERT INTO comment_reactions (comment_id, user_id, reaction) VALUES ($1, $2, $3)",
        [comment_id, userId, reaction]
      );
    }

    res.json({
      success: true,
      message: "Reaction updated",
      data: null
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to react to comment" });
  }
};

// ---------------------- GET COMMENTS (SORTED BY ENGAGEMENT) ----------------------
export const getComments = async (req, res) => {
  const postId = req.params.id;

  try {
    const result = await db.query(
      `
      SELECT 
        c.*,
        u.username,
        u.profile_pic,
        COALESCE(l.like_count, 0) AS likes,
        COALESCE(d.dislike_count, 0) AS dislikes,
        COALESCE(r.reply_count, 0) AS replies,
        (
          COALESCE(l.like_count, 0) +
          COALESCE(d.dislike_count, 0) +
          COALESCE(r.reply_count, 0) +
          CASE 
            WHEN c.created_at > NOW() - INTERVAL '1 hour' THEN 2
            WHEN c.created_at > NOW() - INTERVAL '24 hours' THEN 1
            ELSE 0
          END
        ) AS engagement_score
      FROM comments c
      JOIN users u ON c.user_id = u.id

      LEFT JOIN (
        SELECT comment_id, COUNT(*) AS like_count
        FROM comment_reactions
        WHERE reaction = 'like'
        GROUP BY comment_id
      ) l ON l.comment_id = c.id

      LEFT JOIN (
        SELECT comment_id, COUNT(*) AS dislike_count
        FROM comment_reactions
        WHERE reaction = 'dislike'
        GROUP BY comment_id
      ) d ON d.comment_id = c.id

      LEFT JOIN (
        SELECT parent_id, COUNT(*) AS reply_count
        FROM comments
        WHERE parent_id IS NOT NULL
        GROUP BY parent_id
      ) r ON r.parent_id = c.id

      WHERE c.post_id = $1
      ORDER BY engagement_score DESC, c.created_at DESC
      `,
      [postId]
    );

    res.json({
      success: true,
      message: "Comments loaded",
      data: result.rows
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load comments" });
  }
};

// ---------------------- COMMENT COUNT ----------------------
export const getCommentCount = async (req, res) => {
  const postId = req.params.id;

  try {
    const result = await db.query(
      "SELECT COUNT(*) FROM comments WHERE post_id = $1",
      [postId]
    );

    res.json({
      success: true,
      message: "Comment count retrieved",
      data: {
        post_id: postId,
        count: parseInt(result.rows[0].count)
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to get comment count" });
  }
};