import { db } from "../db.js";

export const sendMessage = async (req, res) => {
  try {
    const authUserId = req.user.id;
    const {
      conversation_id,
      text,
      media_url,
      media_type,
      audio_duration,
      reply_to,
      shared_post_id
    } = req.body;

    if (!conversation_id) {
      return res.status(400).json({ message: "conversation_id required" });
    }

    const result = await db.query(
      `
      INSERT INTO messages (
        conversation_id,
        sender_id,
        text,
        media_url,
        media_type,
        audio_duration,
        reply_to,
        shared_post_id
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *
      `,
      [
        conversation_id,
        authUserId,
        text || null,
        media_url || null,
        media_type || null,
        audio_duration || null,
        reply_to || null,
        shared_post_id || null
      ]
    );

    // Create notifications for other conversation members
    await db.query(
      `
      INSERT INTO notifications (user_id, type, conversation_id, from_user_id, message_preview)
      SELECT user_id, 'dm', $1, $2, $3
      FROM conversation_members
      WHERE conversation_id = $1 AND user_id != $2
      `,
      [conversation_id, authUserId, text || media_type]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("sendMessage error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const result = await db.query(
      `
      SELECT m.*
      FROM messages m
      WHERE m.conversation_id = $1
      ORDER BY m.created_at DESC
      LIMIT $2 OFFSET $3
      `,
      [conversationId, limit, offset]
    );

    res.json(result.rows);
  } catch (err) {
    console.error("getMessages error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const sharePost = async (req, res) => {
  try {
    const authUserId = req.user.id;
    const { conversation_id, post_id } = req.body;

    if (!conversation_id || !post_id) {
      return res.status(400).json({ message: "conversation_id and post_id required" });
    }

    const result = await db.query(
      `
      INSERT INTO messages (conversation_id, sender_id, shared_post_id)
      VALUES ($1, $2, $3)
      RETURNING *
      `,
      [conversation_id, authUserId, post_id]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("sharePost error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};
