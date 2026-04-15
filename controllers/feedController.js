import { db } from "../db.js";

// Rating to emoji mapping (1-5 scale)
const ratingToEmoji = {
  1: "😡",
  2: "😕",
  3: "🙂",
  4: "😋",
  5: "🤩"
};

// --------------------- HELPER: GET NORMAL FEED (following + liked) ---------------------
const getNormalFeed = async (userId, cursor, limit) => {
  try {
    // 1. Posts from users you follow
    const followingPosts = await db.query(
      `SELECT posts.* FROM posts
       WHERE user_id IN (
         SELECT following_id FROM follows WHERE follower_id = $1
       )
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    // 2. Posts you liked (fallback)
    const likedPosts = await db.query(
      `SELECT posts.* FROM posts
       JOIN likes ON likes.post_id = posts.id
       WHERE likes.user_id = $1
       ORDER BY likes.created_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    return [...followingPosts.rows, ...likedPosts.rows];
  } catch (err) {
    console.error("Error fetching normal feed:", err);
    return [];
  }
};

// --------------------- HELPER: GET FELLA FEED (member + public) ---------------------
const getFellaFeed = async (userId, cursor, limit) => {
  try {
    // 1. Fella posts user is a member of
    const memberPosts = await db.query(
      `SELECT fp.* FROM fella_posts fp
       JOIN fella_post_members fpm ON fpm.fella_post_id = fp.id
       WHERE fpm.user_id = $1
       ORDER BY fp.created_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    // 2. Recent public fella posts (fallback)
    const publicPosts = await db.query(
      `SELECT * FROM fella_posts
       WHERE privacy = 'public'
       ORDER BY created_at DESC
       LIMIT $1`,
      [limit]
    );

    return [...memberPosts.rows, ...publicPosts.rows];
  } catch (err) {
    console.error("Error fetching fella feed:", err);
    return [];
  }
};

// --------------------- MAIN FEED ENDPOINT ---------------------
export const getFeed = async (req, res) => {
  try {
    const userId = req.user.id;
    const maxDistance = req.query.maxDistance || 10; // 10 km default
    const { latitude, longitude, limit = 20, offset = 0 } = req.query;

    // Admins bypass privacy and visibility restrictions
    if (req.user.role === 'admin') {
      const result = await db.query(
        `SELECT 
          p.id,
          p.user_id,
          p.text,
          p.latitude,
          p.longitude,
          p.is_public,
          p.created_at,
          p.restaurant_id,
          'normal' AS post_type,
          r.id AS restaurant_id,
          r.name AS restaurant_name,
          r.address AS restaurant_address,
          r.rating AS restaurant_rating
        FROM posts p
        LEFT JOIN restaurants r ON r.id = p.restaurant_id
        ORDER BY p.created_at DESC
        LIMIT $1 OFFSET $2`,
        [limit, offset]
      );

      const transformedData = result.rows.map(post => ({
        id: post.id,
        user_id: post.user_id,
        text: post.text,
        latitude: post.latitude,
        longitude: post.longitude,
        is_public: post.is_public,
        created_at: post.created_at,
        post_type: post.post_type,
        restaurant: post.restaurant_id ? {
          id: post.restaurant_id,
          name: post.restaurant_name,
          rating: post.restaurant_rating,
          ratingEmoji: ratingToEmoji[Math.round(post.restaurant_rating)] || null,
          distance: null,
          address: post.restaurant_address
        } : {
          id: null,
          name: "My Local Spot",
          rating: null,
          ratingEmoji: null,
          distance: null,
          address: null
        }
      }));

      return res.status(200).json({
        success: true,
        message: "Feed retrieved successfully (admin view).",
        data: transformedData,
        pagination: {
          limit: Number(limit),
          offset: Number(offset),
          nextOffset: null,
          hasMore: false
        }
      });
    }

    if (!latitude || !longitude) {
      return res.status(400).json({
        success: false,
        message: "Feed requires user latitude and longitude."
      });
    }

    const result = await db.query(
      `SELECT 
        p.id,
        p.user_id,
        p.text,
        p.latitude,
        p.longitude,
        p.is_public,
        p.created_at,
        p.restaurant_id,
        'normal' AS post_type,
        r.id AS restaurant_id,
        r.name AS restaurant_name,
        r.address AS restaurant_address,
        r.rating AS restaurant_rating,
        (
          CASE 
            WHEN r.latitude IS NOT NULL THEN (
              6371 * acos(
                cos(radians($1)) *
                cos(radians(r.latitude)) *
                cos(radians(r.longitude) - radians($2)) +
                sin(radians($1)) *
                sin(radians(r.latitude))
              )
            )
            ELSE NULL
          END
        ) AS restaurant_distance,
        CASE 
          WHEN p.is_public = true THEN (
            6371 * acos(
              cos(radians($1)) *
              cos(radians(p.latitude)) *
              cos(radians(p.longitude) - radians($2)) +
              sin(radians($1)) *
              sin(radians(p.latitude))
            )
          )
          ELSE NULL
        END AS distance
      FROM posts p
      LEFT JOIN restaurants r ON r.id = p.restaurant_id
      LEFT JOIN follows f
        ON f.following_id = p.user_id
        AND f.follower_id = $3
      WHERE 
        (f.follower_id IS NOT NULL)
        OR (p.user_id = $3)
        OR (
          p.is_public = true
          AND p.latitude IS NOT NULL
          AND p.longitude IS NOT NULL
        )
        AND p.user_id NOT IN (
          SELECT blocked_id FROM blocks WHERE blocker_id = $3
        )
        AND p.user_id NOT IN (
          SELECT blocker_id FROM blocks WHERE blocked_id = $3
        )

      UNION ALL

      SELECT 
        fp.id,
        fp.creator_id AS user_id,
        fp.text,
        fp.latitude,
        fp.longitude,
        fp.is_public,
        fp.created_at,
        fp.restaurant_id,
        'fella' AS post_type,
        r2.id AS restaurant_id,
        r2.name AS restaurant_name,
        r2.address AS restaurant_address,
        r2.rating AS restaurant_rating,
        (
          CASE 
            WHEN r2.latitude IS NOT NULL THEN (
              6371 * acos(
                cos(radians($1)) *
                cos(radians(r2.latitude)) *
                cos(radians(r2.longitude) - radians($2)) +
                sin(radians($1)) *
                sin(radians(r2.latitude))
              )
            )
            ELSE NULL
          END
        ) AS restaurant_distance,
        CASE 
          WHEN fp.is_public = true THEN (
            6371 * acos(
              cos(radians($1)) *
              cos(radians(fp.latitude)) *
              cos(radians(fp.longitude) - radians($2)) +
              sin(radians($1)) *
              sin(radians(fp.latitude))
            )
          )
          ELSE NULL
        END AS distance
      FROM fella_posts fp
      LEFT JOIN restaurants r2 ON r2.id = fp.restaurant_id
      LEFT JOIN fella_collaborators fc
        ON fc.post_id = fp.id
        AND fc.user_id = $3
      LEFT JOIN follows f2
        ON f2.following_id = fp.creator_id
        AND f2.follower_id = $3
      WHERE 
        (fc.user_id IS NOT NULL)
        OR (f2.follower_id IS NOT NULL)
        OR (
          fp.is_public = true
          AND fp.latitude IS NOT NULL
          AND fp.longitude IS NOT NULL
        )
        AND fp.creator_id NOT IN (
          SELECT blocked_id FROM blocks WHERE blocker_id = $3
        )
        AND fp.creator_id NOT IN (
          SELECT blocker_id FROM blocks WHERE blocked_id = $3
        )

      ORDER BY 
        CASE WHEN is_public = true THEN distance END ASC,
        created_at DESC
      LIMIT $4 OFFSET $5`,
      [latitude, longitude, userId, limit, offset]
    );

    // Transform results to include restaurant data
    const transformedData = result.rows.map(post => ({
      id: post.id,
      user_id: post.user_id,
      text: post.text,
      latitude: post.latitude,
      longitude: post.longitude,
      is_public: post.is_public,
      created_at: post.created_at,
      post_type: post.post_type,
      distance: post.distance,
      restaurant: post.restaurant_id ? {
        id: post.restaurant_id,
        name: post.restaurant_name,
        rating: post.restaurant_rating,
        ratingEmoji: ratingToEmoji[Math.round(post.restaurant_rating)] || null,
        distance: post.restaurant_distance ? parseFloat(post.restaurant_distance.toFixed(1)) : null,
        address: post.restaurant_address
      } : {
        id: null,
        name: "My Local Spot",
        rating: null,
        ratingEmoji: null,
        distance: null,
        address: null
      }
    }));

    // Check if there are more results
    const hasMoreResult = await db.query(
      `SELECT COUNT(*) AS total FROM (
        SELECT p.id FROM posts p
        LEFT JOIN follows f
          ON f.following_id = p.user_id
          AND f.follower_id = $3
        WHERE 
          (f.follower_id IS NOT NULL)
          OR (p.user_id = $3)
          OR (
            p.is_public = true
            AND p.latitude IS NOT NULL
            AND p.longitude IS NOT NULL
          )
          AND p.user_id NOT IN (
            SELECT blocked_id FROM blocks WHERE blocker_id = $3
          )
          AND p.user_id NOT IN (
            SELECT blocker_id FROM blocks WHERE blocked_id = $3
          )
        
        UNION ALL
        
        SELECT fp.id FROM fella_posts fp
        LEFT JOIN fella_collaborators fc
          ON fc.post_id = fp.id
          AND fc.user_id = $3
        LEFT JOIN follows f2
          ON f2.following_id = fp.creator_id
          AND f2.follower_id = $3
        WHERE 
          (fc.user_id IS NOT NULL)
          OR (f2.follower_id IS NOT NULL)
          OR (
            fp.is_public = true
            AND fp.latitude IS NOT NULL
            AND fp.longitude IS NOT NULL
          )
          AND fp.creator_id NOT IN (
            SELECT blocked_id FROM blocks WHERE blocker_id = $3
          )
          AND fp.creator_id NOT IN (
            SELECT blocker_id FROM blocks WHERE blocked_id = $3
          )
      ) AS combined_posts`,
      [latitude, longitude, userId]
    );

    const total = Number(hasMoreResult.rows[0].total);
    const hasMore = offset + limit < total;
    const nextOffset = hasMore ? Number(offset) + Number(limit) : null;

    return res.status(200).json({
      success: true,
      message: "Feed retrieved successfully.",
      data: transformedData,
      pagination: {
        limit: Number(limit),
        offset: Number(offset),
        nextOffset,
        hasMore
      }
    });

  } catch (error) {
    console.error("getFeed error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error retrieving feed."
    });
  }
};

// --------------------- GET NEARBY PUBLIC POSTS ---------------------
export const getNearbyPublicPosts = async (userId) => {
  try {
    // 1. Get user's location
    const userResult = await db.query(
      `SELECT latitude, longitude FROM users WHERE id = $1`,
      [userId]
    );

    if (userResult.rows.length === 0) return [];

    const { latitude, longitude } = userResult.rows[0];

    if (!latitude || !longitude) return [];

    // 5 miles in meters
    const radius = 8046.72;

    const result = await db.query(
      `
      SELECT 
        p.*,
        u.username,
        u.profile_pic
      FROM posts p
      JOIN users u ON u.id = p.user_id
      WHERE 
        p.is_public = TRUE
        AND p.latitude IS NOT NULL
        AND p.longitude IS NOT NULL
        AND earth_distance(
              ll_to_earth($1, $2),
              ll_to_earth(p.latitude, p.longitude)
            ) < $3
        AND p.user_id NOT IN (
              SELECT blocked_id FROM blocks WHERE blocker_id = $4
            )
        AND p.user_id NOT IN (
              SELECT blocker_id FROM blocks WHERE blocked_id = $4
            )
      ORDER BY p.created_at DESC
      `,
      [latitude, longitude, radius, userId]
    );

    return result.rows;

  } catch (err) {
    console.error("Error fetching nearby public posts:", err);
    return [];
  }
};

// --------------------- GET NEARBY PUBLIC FELLA POSTS ---------------------
export const getNearbyPublicFellaPosts = async (userId) => {
  try {
    // 1. Get user's location
    const userResult = await db.query(
      `SELECT latitude, longitude FROM users WHERE id = $1`,
      [userId]
    );

    if (userResult.rows.length === 0) return [];

    const { latitude, longitude } = userResult.rows[0];

    if (!latitude || !longitude) return [];

    // 5 miles in meters
    const radius = 8046.72;

    const result = await db.query(
      `
      SELECT 
        fp.*,
        u.username AS creator_username,
        u.profile_pic AS creator_profile_pic,
        (
          SELECT COUNT(*) FROM fella_post_media WHERE fella_post_id = fp.id
        ) AS media_count,
        (
          SELECT COUNT(*) FROM fella_post_text WHERE fella_post_id = fp.id
        ) AS text_count
      FROM fella_posts fp
      JOIN users u ON u.id = fp.creator_id
      WHERE 
        fp.is_public = TRUE
        AND fp.latitude IS NOT NULL
        AND fp.longitude IS NOT NULL
        AND earth_distance(
              ll_to_earth($1, $2),
              ll_to_earth(fp.latitude, fp.longitude)
            ) < $3
        AND fp.creator_id NOT IN (
              SELECT blocked_id FROM blocks WHERE blocker_id = $4
            )
        AND fp.creator_id NOT IN (
              SELECT blocker_id FROM blocks WHERE blocked_id = $4
            )
      ORDER BY fp.created_at DESC
      `,
      [latitude, longitude, radius, userId]
    );

    return result.rows;

  } catch (err) {
    console.error("Error fetching nearby public fella posts:", err);
    return [];
  }
};