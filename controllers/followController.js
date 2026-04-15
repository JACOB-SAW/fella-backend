import { db } from "../db.js";
import checkBlocked from "../utils/checkBlocked.js";

export const followUser = async (req, res) => {
  const followerId = req.user.id;
  const { user_id } = req.body; // the person you want to follow

  if (followerId === user_id) {
    return res.status(400).json({ error: "You cannot follow yourself" });
  }

  try {
    if (await checkBlocked(followerId, user_id)) {
      return res.status(403).json({
        success: false,
        message: "You cannot interact with this user."
      });
    }

    // Check if already following
    const existing = await db.query(
      "SELECT * FROM follows WHERE follower_id = $1 AND following_id = $2",
      [followerId, user_id]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: "Already following" });
    }

    await db.query(
      "INSERT INTO follows (follower_id, following_id) VALUES ($1, $2)",
      [followerId, user_id]
    );

    res.json({
      success: true,
      message: "Followed successfully",
      data: null
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to follow user" });
  }
};

export const unfollowUser = async (req, res) => {
  const followerId = req.user.id;
  const { user_id } = req.body;

  try {
    await db.query(
      "DELETE FROM follows WHERE follower_id = $1 AND following_id = $2",
      [followerId, user_id]
    );

    res.json({
      success: true,
      message: "Unfollowed successfully",
      data: null
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to unfollow user" });
  }
};

export const isFollowing = async (req, res) => {
  const followerId = req.user.id;
  const followingId = req.params.id;

  try {
    const result = await db.query(
      "SELECT * FROM follows WHERE follower_id = $1 AND following_id = $2",
      [followerId, followingId]
    );

    res.json({
      success: true,
      message: "Follow status retrieved",
      data: {
        following: result.rows.length > 0
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to check follow status" });
  }
};

export const getFollowCounts = async (req, res) => {
  const userId = req.params.id;

  try {
    const followers = await db.query(
      "SELECT COUNT(*) FROM follows WHERE following_id = $1",
      [userId]
    );

    const following = await db.query(
      "SELECT COUNT(*) FROM follows WHERE follower_id = $1",
      [userId]
    );

    res.json({
      success: true,
      message: "Follow counts retrieved",
      data: {
        user_id: userId,
        followers: parseInt(followers.rows[0].count),
        following: parseInt(following.rows[0].count)
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load follow counts" });
  }
};