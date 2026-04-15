import { db } from "../db.js";

export const startConversation = async (req, res) => {
  try {
    const { userIds, is_group, conversation_name, conversation_pic } = req.body;
    const authUserId = req.user.id; // assuming auth middleware

    if (!Array.isArray(userIds) || userIds.length < 1) {
      return res.status(400).json({ message: "userIds array required" });
    }

    // include current user
    const members = [...new Set([...userIds, authUserId])];

    let conversationId;

    if (!is_group && members.length === 2) {
      // check if 1-1 conversation already exists
      const existing = await db.query(
        `
        SELECT c.conversation_id
        FROM conversations c
        JOIN conversation_members cm1 ON cm1.conversation_id = c.conversation_id
        JOIN conversation_members cm2 ON cm2.conversation_id = c.conversation_id
        WHERE c.is_group = FALSE
          AND cm1.user_id = $1
          AND cm2.user_id = $2
        `,
        [members[0], members[1]]
      );

      if (existing.rows.length > 0) {
        conversationId = existing.rows[0].conversation_id;
        return res.json({ conversation_id: conversationId, created: false });
      }
    }

    // create new conversation
    const convoResult = await db.query(
      `
      INSERT INTO conversations (is_group, created_by, conversation_name, conversation_pic)
      VALUES ($1, $2, $3, $4)
      RETURNING conversation_id
      `,
      [!!is_group, authUserId, conversation_name || null, conversation_pic || null]
    );

    conversationId = convoResult.rows[0].conversation_id;

    // insert members
    const values = members
      .map((uid, idx) => `($1, $${idx + 2}, 'member')`)
      .join(', ');

    await db.query(
      `
      INSERT INTO conversation_members (conversation_id, user_id, role)
      VALUES ${values}
      `,
      [conversationId, ...members]
    );

    res.status(201).json({ conversation_id: conversationId, created: true });
  } catch (err) {
    console.error("startConversation error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getUserConversations = async (req, res) => {
  try {
    const authUserId = req.user.id;

    const result = await db.query(
      `
      SELECT c.conversation_id, c.is_group, c.conversation_name, c.conversation_pic, c.created_at
      FROM conversations c
      JOIN conversation_members cm ON cm.conversation_id = c.conversation_id
      WHERE cm.user_id = $1
      ORDER BY c.created_at DESC
      `,
      [authUserId]
    );

    res.json(result.rows);
  } catch (err) {
    console.error("getUserConversations error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const addMember = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { user_id } = req.body;

    await db.query(
      `
      INSERT INTO conversation_members (conversation_id, user_id)
      VALUES ($1, $2)
      ON CONFLICT DO NOTHING
      `,
      [conversationId, user_id]
    );

    res.status(201).json({ message: "Member added" });
  } catch (err) {
    console.error("addMember error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const removeMember = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { user_id } = req.body;

    await db.query(
      `
      DELETE FROM conversation_members
      WHERE conversation_id = $1 AND user_id = $2
      `,
      [conversationId, user_id]
    );

    res.json({ message: "Member removed" });
  } catch (err) {
    console.error("removeMember error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};
