import { db } from "../db.js";
import validateTimer from "../utils/validateFellaTimer.js";
import calculateExpiresAt from "../utils/calculateExpiresAt.js";
import checkBlocked from "../utils/checkBlocked.js";

// --------------------- CREATE FELLA POST ---------------------
export const createFellaPost = async (req, res) => {
  const userId = req.user.id;
  const { title, duration, member_ids, latitude, longitude, isPublic } = req.body;

  const timerCheck = validateTimer(duration);
  if (!timerCheck.valid) {
    return res.status(400).json({
      success: false,
      message: timerCheck.message
    });
  }

  try {
    const expires_at = calculateExpiresAt(duration);

    // Validate isPublic
    const publicFlag = Boolean(isPublic);

    // If public, require coordinates
    if (publicFlag) {
      if (latitude === undefined || longitude === undefined) {
        return res.status(400).json({
          success: false,
          message: "Public posts require latitude and longitude."
        });
      }
    }

    // Validate coordinate ranges if provided
    if (latitude !== undefined) {
      if (latitude < -90 || latitude > 90) {
        return res.status(400).json({
          success: false,
          message: "Latitude must be between -90 and 90."
        });
      }
    }

    if (longitude !== undefined) {
      if (longitude < -180 || longitude > 180) {
        return res.status(400).json({
          success: false,
          message: "Longitude must be between -180 and 180."
        });
      }
    }

    // 1. Create the fella post
    const postResult = await db.query(
      `INSERT INTO fella_posts (creator_id, title, expires_at, latitude, longitude, is_public)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, title, expires_at, latitude || null, longitude || null, publicFlag]
    );

    const fellaPost = postResult.rows[0];

    // 2. Add creator as a member
    await db.query(
      `INSERT INTO fella_post_members (fella_post_id, user_id)
       VALUES ($1, $2)`,
      [fellaPost.id, userId]
    );

    // 3. Add additional members
    if (member_ids && member_ids.length > 0) {
      const values = member_ids.map((id) => `(${fellaPost.id}, ${id})`).join(",");
      await db.query(
        `INSERT INTO fella_post_members (fella_post_id, user_id)
         VALUES ${values}`
      );
    }

    res.json({
      message: "Fella post created",
      fella_post: fellaPost
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create fella post" });
  }
};

// --------------------- EDIT FELLA POST ---------------------
export const editFellaPost = async (req, res) => {
  const userId = req.user.id;
  const fellaPostId = req.params.id;
  const { title, duration, isPublic, latitude, longitude } = req.body;

  const timerCheck = validateTimer(duration);
  if (!timerCheck.valid) {
    return res.status(400).json({
      success: false,
      message: timerCheck.message
    });
  }

  try {
    // Get the fella post to verify ownership
    const postCheck = await db.query(
      `SELECT * FROM fella_posts WHERE id = $1`,
      [fellaPostId]
    );

    if (postCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Fella Post not found."
      });
    }

    const post = postCheck.rows[0];

    if (await checkBlocked(userId, post.creator_id)) {
      return res.status(403).json({
        success: false,
        message: "You cannot interact with this Fella Post."
      });
    }

    // Verify user is creator
    if (post.creator_id !== userId) {
      return res.status(403).json({
        success: false,
        message: "You can only edit your own Fella Post."
      });
    }

    // Timer validation (edit)
    const MIN_DURATION = 5;          // minutes
    const MAX_DURATION = 720;        // 12 hours in minutes

    if (duration !== undefined) {
      if (duration < MIN_DURATION) {
        return res.status(400).json({
          success: false,
          message: "Fella Post timer must be at least 5 minutes."
        });
      }

      if (duration > MAX_DURATION) {
        return res.status(400).json({
          success: false,
          message: "Fella Post timer cannot exceed 12 hours."
        });
      }
    }

    // Build updates
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (title !== undefined) {
      updates.push(`title = $${paramCount++}`);
      values.push(title);
    }

    if (duration !== undefined) {
      const newExpiresAt = calculateExpiresAt(duration);
      updates.push(`expires_at = $${paramCount++}`);
      values.push(newExpiresAt);
    }

    if (isPublic !== undefined) {
      updates.push(`is_public = $${paramCount++}`);
      values.push(Boolean(isPublic));
    }

    if (latitude !== undefined) {
      updates.push(`latitude = $${paramCount++}`);
      values.push(latitude);
    }

    if (longitude !== undefined) {
      updates.push(`longitude = $${paramCount++}`);
      values.push(longitude);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No fields to update."
      });
    }

    values.push(fellaPostId);
    const query = `UPDATE fella_posts SET ${updates.join(", ")} WHERE id = $${paramCount} RETURNING *`;

    const result = await db.query(query, values);

    return res.status(200).json({
      success: true,
      message: "Fella Post updated successfully.",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("editFellaPost error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error updating Fella Post."
    });
  }
};

// --------------------- ADD MEDIA TO FELLA POST ---------------------
export const addFellaMedia = async (req, res) => {
  const userId = req.user.id;
  const { fella_post_id, media_url, media_type } = req.body;

  try {
    const postResult = await db.query(
      "SELECT creator_id FROM fella_posts WHERE id = $1",
      [fella_post_id]
    );

    if (postResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Fella Post not found",
        data: null
      });
    }

    if (await checkBlocked(userId, postResult.rows[0].creator_id)) {
      return res.status(403).json({
        success: false,
        message: "You cannot interact with this Fella Post.",
        data: null
      });
    }

    // 1. Verify user is a member of the fella post
    const memberCheck = await db.query(
      `SELECT * FROM fella_post_members 
       WHERE fella_post_id = $1 AND user_id = $2`,
      [fella_post_id, userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "You are not a member of this Fella Post",
        data: null
      });
    }

    // 2. Insert media
    const result = await db.query(
      `INSERT INTO fella_post_media (fella_post_id, user_id, media_url, media_type)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [fella_post_id, userId, media_url, media_type]
    );

    return res.json({
      success: true,
      message: "Media added to Fella Post",
      data: result.rows[0]
    });

  } catch (err) {
    console.error("Error adding Fella media:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to add media",
      data: null
    });
  }
};

// --------------------- ADD TEXT ENTRY TO FELLA POST ---------------------
export const addFellaText = async (req, res) => {
  const userId = req.user.id;
  const { fella_post_id, text, media, latitude, longitude, isPublic } = req.body;

  try {
    const postResult = await db.query(
      "SELECT creator_id FROM fella_posts WHERE id = $1",
      [fella_post_id]
    );

    if (postResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Fella Post not found",
        data: null
      });
    }

    if (await checkBlocked(userId, postResult.rows[0].creator_id)) {
      return res.status(403).json({
        success: false,
        message: "You cannot interact with this Fella Post.",
        data: null
      });
    }

    // 1. Verify user is a member of the fella post
    const memberCheck = await db.query(
      `SELECT * FROM fella_post_members 
       WHERE fella_post_id = $1 AND user_id = $2`,
      [fella_post_id, userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "You are not a member of this Fella Post",
        data: null
      });
    }

    // 2. Validate isPublic
    const publicFlag = Boolean(isPublic);

    // If public, require coordinates
    if (publicFlag) {
      if (latitude === undefined || longitude === undefined) {
        return res.status(400).json({
          success: false,
          message: "Public posts require latitude and longitude."
        });
      }
    }

    // Validate coordinate ranges if provided
    if (latitude !== undefined) {
      if (latitude < -90 || latitude > 90) {
        return res.status(400).json({
          success: false,
          message: "Latitude must be between -90 and 90."
        });
      }
    }

    if (longitude !== undefined) {
      if (longitude < -180 || longitude > 180) {
        return res.status(400).json({
          success: false,
          message: "Longitude must be between -180 and 180."
        });
      }
    }

    // 3. Insert text entry with location and visibility
    const result = await db.query(
      `INSERT INTO fella_post_text (fella_post_id, user_id, text, latitude, longitude, is_public)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [fella_post_id, userId, text, latitude || null, longitude || null, publicFlag]
    );

    return res.json({
      success: true,
      message: "Text entry added to Fella Post",
      data: result.rows[0]
    });

  } catch (err) {
    console.error("Error adding Fella text:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to add text entry",
      data: null
    });
  }
};

// --------------------- EDIT TEXT ENTRY (5-MINUTE WINDOW) ---------------------
export const editFellaText = async (req, res) => {
  const userId = req.user.id;
  const textId = req.params.id;
  const { new_text } = req.body;

  try {
    // 1. Fetch the text entry
    const textResult = await db.query(
      `SELECT * FROM fella_post_text WHERE id = $1`,
      [textId]
    );

    if (textResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Text entry not found",
        data: null
      });
    }

    const textEntry = textResult.rows[0];

    // 2. Ensure the user owns this text entry
    if (textEntry.user_id !== userId) {
      return res.status(403).json({
        success: false,
        message: "You can only edit your own text entries",
        data: null
      });
    }

    // 3. Enforce 5-minute edit window
    const createdAt = new Date(textEntry.created_at);
    const now = new Date();
    const diffMinutes = (now - createdAt) / 1000 / 60;

    if (diffMinutes > 5) {
      return res.status(403).json({
        success: false,
        message: "Edit window has expired (5 minutes)",
        data: null
      });
    }

    // 4. Update the text entry
    const updateResult = await db.query(
      `UPDATE fella_post_text
       SET text = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [new_text, textId]
    );

    return res.json({
      success: true,
      message: "Text entry updated",
      data: updateResult.rows[0]
    });

  } catch (err) {
    console.error("Error editing Fella text:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to edit text entry",
      data: null
    });
  }
};

// --------------------- LOCK FELLA POST ---------------------
export const lockFellaPost = async (req, res) => {
  const userId = req.user.id;
  const fellaPostId = req.params.id;

  try {
    // 1. Verify user is a member of the fella post
    const memberCheck = await db.query(
      `SELECT * FROM fella_post_members 
       WHERE fella_post_id = $1 AND user_id = $2`,
      [fellaPostId, userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "You are not a member of this Fella Post",
        data: null
      });
    }

    // 2. Lock the post
    const result = await db.query(
      `UPDATE fella_posts
       SET is_locked = TRUE, locked_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [fellaPostId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Fella Post not found",
        data: null
      });
    }

    return res.json({
      success: true,
      message: "Fella Post has been locked",
      data: result.rows[0]
    });

  } catch (err) {
    console.error("Error locking Fella Post:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to lock Fella Post",
      data: null
    });
  }
};

// --------------------- VOTE TO DELETE FELLA POST ---------------------
export const voteDeleteFellaPost = async (req, res) => {
  const userId = req.user.id;
  const fellaPostId = req.params.id;

  try {
    const postResult = await db.query(
      "SELECT creator_id FROM fella_posts WHERE id = $1",
      [fellaPostId]
    );

    if (postResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Fella Post not found",
        data: null
      });
    }

    if (await checkBlocked(userId, postResult.rows[0].creator_id)) {
      return res.status(403).json({
        success: false,
        message: "You cannot interact with this Fella Post.",
        data: null
      });
    }

    // 1. Verify user is a member of the fella post
    const memberCheck = await db.query(
      `SELECT * FROM fella_post_members 
       WHERE fella_post_id = $1 AND user_id = $2`,
      [fellaPostId, userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "You are not a member of this Fella Post",
        data: null
      });
    }

    // 2. Check if user already voted
    const existingVote = await db.query(
      `SELECT * FROM fella_delete_votes
       WHERE fella_post_id = $1 AND user_id = $2`,
      [fellaPostId, userId]
    );

    if (existingVote.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: "You have already voted to delete this post",
        data: null
      });
    }

    // 3. Insert new vote
    await db.query(
      `INSERT INTO fella_delete_votes (fella_post_id, user_id)
       VALUES ($1, $2)`,
      [fellaPostId, userId]
    );

    // 4. Count total votes
    const voteCountResult = await db.query(
      `SELECT COUNT(*) FROM fella_delete_votes
       WHERE fella_post_id = $1`,
      [fellaPostId]
    );

    const voteCount = parseInt(voteCountResult.rows[0].count);

    // 5. Count total members
    const memberCountResult = await db.query(
      `SELECT COUNT(*) FROM fella_post_members
       WHERE fella_post_id = $1`,
      [fellaPostId]
    );

    const memberCount = parseInt(memberCountResult.rows[0].count);

    // 6. If majority reached → delete post
    const threshold = Math.ceil(memberCount / 2);

    if (voteCount >= threshold) {
      await db.query(`DELETE FROM fella_posts WHERE id = $1`, [fellaPostId]);

      return res.json({
        success: true,
        message: "Fella Post deleted by group vote",
        data: { deleted: true }
      });
    }

    // 7. Otherwise return updated vote count
    return res.json({
      success: true,
      message: "Vote recorded",
      data: {
        votes: voteCount,
        required: threshold,
        deleted: false
      }
    });

  } catch (err) {
    console.error("Error voting to delete Fella Post:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to submit delete vote",
      data: null
    });
  }
};

// --------------------- GET FULL FELLA POST ---------------------
export const getFellaPost = async (req, res) => {
  const fellaPostId = req.params.id;

  try {
    // 1. Get main post info
    const postResult = await db.query(
      `SELECT * FROM fella_posts WHERE id = $1`,
      [fellaPostId]
    );

    if (postResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Fella Post not found",
        data: null
      });
    }

    const post = postResult.rows[0];

    // 2. Get members
    const membersResult = await db.query(
      `SELECT users.id, users.username, users.profile_pic
       FROM fella_post_members
       JOIN users ON users.id = fella_post_members.user_id
       WHERE fella_post_id = $1`,
      [fellaPostId]
    );

    // 3. Get media
    const mediaResult = await db.query(
      `SELECT * FROM fella_post_media
       WHERE fella_post_id = $1
       ORDER BY created_at ASC`,
      [fellaPostId]
    );

    // 4. Get text entries
    const textResult = await db.query(
      `SELECT fpt.*, users.username, users.profile_pic
       FROM fella_post_text fpt
       JOIN users ON users.id = fpt.user_id
       WHERE fpt.fella_post_id = $1
       ORDER BY fpt.created_at ASC`,
      [fellaPostId]
    );

    // 5. Get delete vote count
    const voteCountResult = await db.query(
      `SELECT COUNT(*) FROM fella_delete_votes
       WHERE fella_post_id = $1`,
      [fellaPostId]
    );

    const voteCount = parseInt(voteCountResult.rows[0].count);

    // 6. Get total member count (for threshold)
    const memberCount = membersResult.rows.length;
    const threshold = Math.ceil(memberCount / 2);

    // 7. Build final response object
    const fullPost = {
      ...post,
      members: membersResult.rows,
      media: mediaResult.rows,
      text_entries: textResult.rows,
      delete_votes: voteCount,
      delete_threshold: threshold
    };

    return res.json({
      success: true,
      message: "Fella Post retrieved",
      data: fullPost
    });

  } catch (err) {
    console.error("Error fetching Fella Post:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch Fella Post",
      data: null
    });
  }
};

// --------------------- GET ALL FELLA POSTS FOR A USER ---------------------
export const getUserFellaPosts = async (req, res) => {
  const userId = req.params.userId;

  try {
    // 1. Get all fella posts the user is a member of
    const postsResult = await db.query(
      `SELECT fp.*
       FROM fella_posts fp
       JOIN fella_post_members fpm ON fpm.fella_post_id = fp.id
       WHERE fpm.user_id = $1
       ORDER BY fp.created_at DESC`,
      [userId]
    );

    const posts = postsResult.rows;

    // 2. For each post, fetch media + text counts (lightweight summary)
    const enrichedPosts = [];

    for (const post of posts) {
      const mediaCountResult = await db.query(
        `SELECT COUNT(*) FROM fella_post_media WHERE fella_post_id = $1`,
        [post.id]
      );

      const textCountResult = await db.query(
        `SELECT COUNT(*) FROM fella_post_text WHERE fella_post_id = $1`,
        [post.id]
      );

      const voteCountResult = await db.query(
        `SELECT COUNT(*) FROM fella_delete_votes WHERE fella_post_id = $1`,
        [post.id]
      );

      enrichedPosts.push({
        ...post,
        media_count: parseInt(mediaCountResult.rows[0].count),
        text_count: parseInt(textCountResult.rows[0].count),
        delete_votes: parseInt(voteCountResult.rows[0].count)
      });
    }

    return res.json({
      success: true,
      message: "User Fella Posts retrieved",
      data: enrichedPosts
    });

  } catch (err) {
    console.error("Error fetching user's Fella Posts:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user's Fella Posts",
      data: null
    });
  }
};

// --------------------- ARCHIVE FELLA POST ---------------------
export const archiveFellaPost = async (req, res) => {
  try {
    const { fella_post_id } = req.params;
    const { user_id } = req.body;

    // Check membership
    const memberCheck = await db.query(
      `
      SELECT 1 FROM fella_post_members
      WHERE fella_post_id = $1 AND user_id = $2 AND accepted = true
      `,
      [fella_post_id, user_id]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        error: "You are not a member of this Fella Post"
      });
    }

    await db.query(
      `UPDATE fella_posts SET is_archived = true WHERE id = $1`,
      [fella_post_id]
    );

    return res.json({ success: true, message: "Fella Post archived" });

  } catch (err) {
    console.error("Archive Fella Post Error:", err);
    return res.status(500).json({ success: false, error: "Server error" });
  }
};

// --------------------- UNARCHIVE FELLA POST ---------------------
export const unarchiveFellaPost = async (req, res) => {
  try {
    const { fella_post_id } = req.params;
    const { user_id } = req.body;

    // Check membership
    const memberCheck = await db.query(
      `
      SELECT 1 FROM fella_post_members
      WHERE fella_post_id = $1 AND user_id = $2 AND accepted = true
      `,
      [fella_post_id, user_id]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        error: "You are not a member of this Fella Post"
      });
    }

    await db.query(
      `UPDATE fella_posts SET is_archived = false WHERE id = $1`,
      [fella_post_id]
    );

    return res.json({ success: true, message: "Fella Post unarchived" });

  } catch (err) {
    console.error("Unarchive Fella Post Error:", err);
    return res.status(500).json({ success: false, error: "Server error" });
  }
};