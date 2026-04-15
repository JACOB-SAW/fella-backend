import { db } from "../db.js";

export const updatePrivacy = async (req, res) => {
  const userId = req.user.id;
  const { privacy } = req.body;

  // Only allow valid values
  const allowed = ["public", "friends", "private"];
  if (!allowed.includes(privacy)) {
    return res.status(400).json({ error: "Invalid privacy setting" });
  }

  try {
    await db.query(
      "UPDATE users SET privacy = $1 WHERE id = $2",
      [privacy, userId]
    );

    res.json({
      success: true,
      message: "Privacy updated successfully",
      data: {
        privacy
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update privacy" });
  }
};

export const updateProfile = async (req, res) => {
  const userId = req.user.id;
  const { username, bio, profile_pic } = req.body;

  try {
    const result = await db.query(
      "UPDATE users SET username = $1, bio = $2, profile_pic = $3 WHERE id = $4 RETURNING id, email, username, bio, profile_pic, privacy, created_at",
      [username, bio, profile_pic, userId]
    );

    res.json({
      success: true,
      message: "Profile updated successfully",
      data: result.rows[0]
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update profile" });
  }
};

export const blockUser = async (req, res) => {
  const blockerId = req.user.id;
  const blockedId = parseInt(req.params.userId, 10);

  if (blockerId === blockedId) {
    return res.status(400).json({
      success: false,
      message: "You cannot block yourself."
    });
  }

  try {
    await db.query(
      `INSERT INTO blocks (blocker_id, blocked_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [blockerId, blockedId]
    );

    await db.query(
      `DELETE FROM follows
       WHERE (follower_id = $1 AND following_id = $2)
          OR (follower_id = $2 AND following_id = $1)`,
      [blockerId, blockedId]
    );

    return res.json({
      success: true,
      message: "User blocked successfully."
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Server error while blocking user."
    });
  }
};

export const unblockUser = async (req, res) => {
  const blockerId = req.user.id;
  const blockedId = parseInt(req.params.userId, 10);

  try {
    const result = await db.query(
      `DELETE FROM blocks
       WHERE blocker_id = $1 AND blocked_id = $2`,
      [blockerId, blockedId]
    );

    if (result.rowCount === 0) {
      return res.status(400).json({
        success: false,
        message: "You have not blocked this user."
      });
    }

    return res.json({
      success: true,
      message: "User unblocked successfully."
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Server error while unblocking user."
    });
  }
};