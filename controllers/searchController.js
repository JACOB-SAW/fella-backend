import { db } from "../db.js";

export const searchAll = async (req, res) => {
  const userId = req.user.id;
  const query = req.query.q?.trim();

  if (!query || query.length === 0) {
    return res.json({
      success: true,
      message: "Empty search",
      data: { users: [], posts: [], fellas: [] }
    });
  }

  try {
    // Log recent search
    await db.query(
      `
      INSERT INTO recent_searches (user_id, query)
      VALUES ($1, $2)
      `,
      [userId, query]
    );

    // Update trending searches
    await db.query(
      `
      INSERT INTO trending_searches (query, search_count)
      VALUES ($1, 1)
      ON CONFLICT (query)
      DO UPDATE SET search_count = trending_searches.search_count + 1,
                    updated_at = NOW()
      `,
      [query]
    );

    // USERS
    let usersResult;
    if (req.user.role === 'admin') {
      // Admins see all users
      usersResult = await db.query(
        `
        SELECT id, username, full_name, avatar
        FROM users
        WHERE (username ILIKE $1 OR full_name ILIKE $1)
        LIMIT 20
        `,
        [`%${query}%`]
      );
    } else {
      usersResult = await db.query(
        `
        SELECT id, username, full_name, avatar
        FROM users
        WHERE (username ILIKE $1 OR full_name ILIKE $1)
          AND id NOT IN (
            SELECT blocked_id FROM blocks WHERE blocker_id = $2
          )
          AND id NOT IN (
            SELECT blocker_id FROM blocks WHERE blocked_id = $2
          )
        LIMIT 20
        `,
        [`%${query}%`, userId]
      );
    }

    // POSTS
    const postsResult = await db.query(
      `
      SELECT p.*, u.username, u.profile_pic
      FROM posts p
      JOIN users u ON u.id = p.user_id
      WHERE 
        p.text ILIKE $1
        OR p.hashtags ILIKE $1
      ORDER BY p.created_at DESC
      LIMIT 20
      `,
      [`%${query}%`]
    );

    // FELLA POSTS
    const fellasResult = await db.query(
      `
      SELECT fp.*, u.username AS creator_username, u.profile_pic AS creator_profile_pic
      FROM fella_posts fp
      JOIN users u ON u.id = fp.creator_id
      WHERE 
        fp.title ILIKE $1
        OR EXISTS (
          SELECT 1 FROM fella_post_text fpt
          WHERE fpt.fella_post_id = fp.id
          AND fpt.text ILIKE $1
        )
      ORDER BY fp.created_at DESC
      LIMIT 20
      `,
      [`%${query}%`]
    );

    return res.json({
      success: true,
      message: "Search results",
      data: {
        users: usersResult.rows,
        posts: postsResult.rows,
        fellas: fellasResult.rows
      }
    });

  } catch (err) {
    console.error("Search error:", err);
    return res.status(500).json({
      success: false,
      message: "Search failed",
      data: null
    });
  }
};

// --------------------- GET SEARCH SUGGESTIONS ---------------------
export const getSearchSuggestions = async (req, res) => {
  const userId = req.user.id;
  const query = req.query.q?.trim() || "";

  try {
    // 1. Recent searches (limit 10)
    const recent = await db.query(
      `
      SELECT query
      FROM recent_searches
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 10
      `,
      [userId]
    );

    // 2. Trending searches (top 10)
    const trending = await db.query(
      `
      SELECT query
      FROM trending_searches
      ORDER BY search_count DESC, updated_at DESC
      LIMIT 10
      `
    );

    // 3. Autocomplete suggestions (users + posts + fella titles)
    let autocomplete = [];
    if (query.length > 0) {
      let users;
      if (req.user.role === 'admin') {
        // Admins see all users
        users = await db.query(
          `
          SELECT username AS suggestion
          FROM users
          WHERE (username ILIKE $1 OR full_name ILIKE $1)
          LIMIT 5
          `,
          [`${query}%`]
        );
      } else {
        users = await db.query(
          `
          SELECT username AS suggestion
          FROM users
          WHERE (username ILIKE $1 OR full_name ILIKE $1)
            AND id NOT IN (
              SELECT blocked_id FROM blocks WHERE blocker_id = $2
            )
            AND id NOT IN (
              SELECT blocker_id FROM blocks WHERE blocked_id = $2
            )
          LIMIT 5
          `,
          [`${query}%`, userId]
        );
      }

      const posts = await db.query(
        `
        SELECT text AS suggestion
        FROM posts
        WHERE text ILIKE $1
        LIMIT 5
        `,
        [`%${query}%`]
      );

      const fellas = await db.query(
        `
        SELECT title AS suggestion
        FROM fella_posts
        WHERE title ILIKE $1
        LIMIT 5
        `,
        [`%${query}%`]
      );

      autocomplete = [
        ...users.rows,
        ...posts.rows,
        ...fellas.rows
      ];
    }

    return res.json({
      success: true,
      message: "Search suggestions",
      data: {
        recent: recent.rows.map(r => r.query),
        trending: trending.rows.map(t => t.query),
        autocomplete: autocomplete.map(a => a.suggestion)
      }
    });

  } catch (err) {
    console.error("Search suggestions error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch search suggestions",
      data: null
    });
  }
};

// --------------------- SEARCH USERS, RESTAURANTS, HASHTAGS ---------------------
export const search = async (req, res) => {
  try {
    const q = req.query.q?.toLowerCase();

    if (!q || q.trim().length === 0) {
      return res.json({
        success: true,
        message: "Empty search",
        data: {
          users: [],
          restaurants: [],
          hashtags: []
        }
      });
    }

    // Search users
    const users = await db.query(
      `SELECT id, username, full_name, avatar
       FROM users
       WHERE LOWER(username) LIKE $1 OR LOWER(full_name) LIKE $1
       LIMIT 10`,
      [`%${q}%`]
    );

    // Search restaurants
    const restaurants = await db.query(
      `SELECT id, name, cover_photo
       FROM restaurants
       WHERE LOWER(name) LIKE $1
       LIMIT 10`,
      [`%${q}%`]
    );

    // Search hashtags
    const hashtags = await db.query(
      `SELECT tag
       FROM hashtags
       WHERE LOWER(tag) LIKE $1
       LIMIT 10`,
      [`%${q}%`]
    );

    res.json({
      success: true,
      message: "Search results",
      data: {
        users: users.rows,
        restaurants: restaurants.rows,
        hashtags: hashtags.rows
      }
    });

  } catch (err) {
    console.error("Search error:", err);
    return res.status(500).json({
      success: false,
      message: "Search failed",
      data: null
    });
  }
};