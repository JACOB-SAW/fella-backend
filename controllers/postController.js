import { db } from "../db.js";
import { incrementRestaurantPopularity, updateRestaurantRating } from "./restaurantController.js";

export const createPost = async (req, res) => {
  try {
    const userId = req.user.id;
    const { text, media, latitude, longitude, isPublic, restaurantId, restaurantRating } = req.body;

    // Validation
    const publicFlag = Boolean(isPublic);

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

    // Validate restaurant rating
    if (restaurantId && !restaurantRating) {
      return res.status(400).json({
        success: false,
        message: "Restaurant rating is required when tagging a restaurant."
      });
    }

    if (restaurantRating && (restaurantRating < 1 || restaurantRating > 5)) {
      return res.status(400).json({
        success: false,
        message: "Restaurant rating must be between 1 and 5."
      });
    }

    // Handle restaurantId - if null, create or get "My Local Spot" fallback
    let finalRestaurantId = restaurantId || null;

    if (!restaurantId && latitude && longitude) {
      // Try to find or create "My Local Spot" at user's location
      const existingSpot = await db.query(
        `SELECT id FROM restaurants 
         WHERE name = 'My Local Spot' 
         AND latitude = $1 
         AND longitude = $2
         LIMIT 1`,
        [latitude, longitude]
      );

      if (existingSpot.rows.length > 0) {
        finalRestaurantId = existingSpot.rows[0].id;
      } else {
        // Create new "My Local Spot" for this location
        const newSpot = await db.query(
          `INSERT INTO restaurants (name, latitude, longitude, rating, total_reviews, popularity_score)
           VALUES ('My Local Spot', $1, $2, 0, 0, 0)
           RETURNING id`,
          [latitude, longitude]
        );
        finalRestaurantId = newSpot.rows[0].id;
      }
    }

    // Insert post
    const result = await db.query(
      `
      INSERT INTO posts (user_id, text, latitude, longitude, is_public, restaurant_id, restaurant_rating)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, user_id, text, latitude, longitude, is_public, restaurant_id, restaurant_rating, created_at
      `,
      [userId, text, latitude || null, longitude || null, publicFlag, finalRestaurantId, restaurantRating || null]
    );

    const post = result.rows[0];

    // Increment restaurant popularity score and update rating
    if (finalRestaurantId) {
      await incrementRestaurantPopularity(finalRestaurantId);
      
      // Update restaurant rating if provided
      if (restaurantRating) {
        await updateRestaurantRating(finalRestaurantId, restaurantRating);
      }
    }

    // Insert media if provided
    if (media && media.length > 0) {
      for (const file of media) {
        await db.query(
          `
          INSERT INTO post_media (post_id, media_url, media_type)
          VALUES ($1, $2, $3)
          `,
          [post.id, file.url, file.type]
        );
      }
    }

    // Extract and insert hashtags from caption
    if (text) {
      const tags = text.match(/#[a-zA-Z0-9_]+/g);
      if (tags && tags.length > 0) {
        // Remove # and deduplicate
        const uniqueTags = [...new Set(tags.map(tag => tag.substring(1).toLowerCase()))];
        
        // Insert hashtags (ON CONFLICT DO NOTHING)
        for (const tag of uniqueTags) {
          await db.query(
            `
            INSERT INTO hashtags (tag)
            VALUES ($1)
            ON CONFLICT DO NOTHING
            `,
            [tag]
          );
        }

        // Get hashtag IDs and insert into post_hashtags
        const tagIds = await db.query(
          `
          SELECT id FROM hashtags
          WHERE tag = ANY($1)
          `,
          [uniqueTags]
        );

        for (const { id: hashtag_id } of tagIds.rows) {
          await db.query(
            `
            INSERT INTO post_hashtags (post_id, hashtag_id)
            VALUES ($1, $2)
            ON CONFLICT DO NOTHING
            `,
            [post.id, hashtag_id]
          );
        }
      }
    }

    return res.status(201).json({
      success: true,
      message: "Post created successfully.",
      data: post
    });

  } catch (error) {
    console.error("createPost error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error creating post."
    });
  }
};

export const deletePost = async (req, res) => {
  try {
    const { post_id } = req.params;

    await db.query(`DELETE FROM posts WHERE id = $1`, [post_id]);

    return res.json({ success: true, message: "Post deleted" });

  } catch (err) {
    console.error("Delete Post Error:", err);
    return res.status(500).json({ success: false, error: "Server error" });
  }
};

export const editPost = async (req, res) => {
  try {
    const userId = req.user.id;
    const postId = req.params.id;
    const { text, latitude, longitude, isPublic, media } = req.body;

    // Check ownership
    const existing = await db.query(
      `SELECT * FROM posts WHERE id = $1 AND user_id = $2`,
      [postId, userId]
    );

    if (existing.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to edit this post."
      });
    }

    // Validation
    const publicFlag = Boolean(isPublic);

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

    // Update post
    const result = await db.query(
      `
      UPDATE posts
      SET text = $1,
          latitude = $2,
          longitude = $3,
          is_public = $4,
          updated_at = NOW()
      WHERE id = $5
      RETURNING id, user_id, text, latitude, longitude, is_public, updated_at
      `,
      [
        text || existing.rows[0].text,
        latitude ?? existing.rows[0].latitude,
        longitude ?? existing.rows[0].longitude,
        publicFlag,
        postId
      ]
    );

    const updatedPost = result.rows[0];

    // Replace media if provided
    if (media) {
      await db.query(`DELETE FROM post_media WHERE post_id = $1`, [postId]);

      for (const file of media) {
        await db.query(
          `
          INSERT INTO post_media (post_id, media_url, media_type)
          VALUES ($1, $2, $3)
          `,
          [postId, file.url, file.type]
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "Post updated successfully.",
      data: updatedPost
    });

  } catch (error) {
    console.error("editPost error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error editing post."
    });
  }
};

export const archivePost = async (req, res) => {
  try {
    const { post_id } = req.params;

    await db.query(
      `UPDATE posts SET is_archived = true WHERE id = $1`,
      [post_id]
    );

    return res.json({ success: true, message: "Post archived" });

  } catch (err) {
    console.error("Archive Post Error:", err);
    return res.status(500).json({ success: false, error: "Server error" });
  }
};

export const unarchivePost = async (req, res) => {
  try {
    const { post_id } = req.params;

    await db.query(
      `UPDATE posts SET is_archived = false WHERE id = $1`,
      [post_id]
    );

    return res.json({ success: true, message: "Post unarchived" });

  } catch (err) {
    console.error("Unarchive Post Error:", err);
    return res.status(500).json({ success: false, error: "Server error" });
  }
};