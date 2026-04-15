import { db } from "../db.js";

// Rating to emoji mapping (1-5 scale)
const ratingToEmoji = {
  1: "😡",
  2: "😕",
  3: "🙂",
  4: "😋",
  5: "🤩"
};

// Helper function to add ratingEmoji to restaurant object
const addRatingEmoji = (restaurant) => {
  const avg = Math.round(restaurant.rating);
  return {
    ...restaurant,
    totalReviews: restaurant.total_reviews,
    popularityScore: restaurant.popularity_score,
    ratingEmoji: ratingToEmoji[avg] || null
  };
};

// --------------------- HELPER: INCREMENT RESTAURANT POPULARITY ---------------------
export const incrementRestaurantPopularity = async (restaurantId) => {
  try {
    if (!restaurantId) return;
    
    await db.query(
      `UPDATE restaurants
       SET popularity_score = popularity_score + 1
       WHERE id = $1`,
      [restaurantId]
    );
  } catch (error) {
    console.error("Error incrementing restaurant popularity:", error);
  }
};

// --------------------- HELPER: UPDATE RESTAURANT RATING ---------------------
export const updateRestaurantRating = async (restaurantId, newRating) => {
  try {
    if (!restaurantId || !newRating) return;
    
    await db.query(
      `UPDATE restaurants
       SET 
         total_reviews = total_reviews + 1,
         rating = (
           (rating * total_reviews) + $1
         ) / (total_reviews + 1)
       WHERE id = $2`,
      [newRating, restaurantId]
    );
  } catch (error) {
    console.error("Error updating restaurant rating:", error);
  }
};

// --------------------- GET NEARBY RESTAURANTS ---------------------
export const getNearbyRestaurants = async (req, res) => {
  try {
    const { latitude, longitude, maxDistance = 10 } = req.query;

    if (!latitude || !longitude) {
      return res.status(400).json({
        success: false,
        message: "Latitude and longitude are required."
      });
    }

    const result = await db.query(
      `SELECT 
        *,
        (
          6371 * acos(
            cos(radians($1)) *
            cos(radians(latitude)) *
            cos(radians(longitude) - radians($2)) +
            sin(radians($1)) *
            sin(radians(latitude))
          )
        ) AS distance
      FROM restaurants
      WHERE latitude IS NOT NULL AND longitude IS NOT NULL
      HAVING (
        6371 * acos(
          cos(radians($1)) *
          cos(radians(latitude)) *
          cos(radians(longitude) - radians($2)) +
          sin(radians($1)) *
          sin(radians(latitude))
        )
      ) <= $3
      ORDER BY distance ASC`,
      [latitude, longitude, maxDistance]
    );

    const data = result.rows.length > 0 
      ? result.rows.map(addRatingEmoji)
      : [{ fallback: true, name: "My Local Spot" }];

    return res.status(200).json({
      success: true,
      message: "Nearby restaurants retrieved successfully.",
      data
    });

  } catch (error) {
    console.error("getNearbyRestaurants error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error retrieving nearby restaurants."
    });
  }
};

// --------------------- GET ALL RESTAURANTS ---------------------
export const getAllRestaurants = async (req, res) => {
  try {
    const { limit = 50, offset = 0, sort = "popular", latitude, longitude } = req.query;

    let orderBy;
    switch (sort) {
      case "rating":
        orderBy = "rating DESC, popularity_score DESC";
        break;
      case "alphabetical":
        orderBy = "name ASC";
        break;
      case "distance":
        if (!latitude || !longitude) {
          return res.status(400).json({
            success: false,
            message: "Distance sort requires latitude and longitude."
          });
        }
        orderBy = `(
          6371 * acos(
            cos(radians(${latitude})) *
            cos(radians(latitude)) *
            cos(radians(longitude) - radians(${longitude})) +
            sin(radians(${latitude})) *
            sin(radians(latitude))
          )
        ) ASC`;
        break;
      case "popular":
      default:
        orderBy = "popularity_score DESC, rating DESC";
        break;
    }

    const result = await db.query(
      `SELECT *, 
        CASE 
          WHEN $3::float IS NOT NULL AND $4::float IS NOT NULL THEN (
            6371 * acos(
              cos(radians($3)) *
              cos(radians(latitude)) *
              cos(radians(longitude) - radians($4)) +
              sin(radians($3)) *
              sin(radians(latitude))
            )
          )
          ELSE NULL
        END AS distance
       FROM restaurants 
       ORDER BY ${orderBy}
       LIMIT $1 OFFSET $2`,
      [limit, offset, latitude || null, longitude || null]
    );

    const countResult = await db.query(`SELECT COUNT(*) AS total FROM restaurants`);
    const total = Number(countResult.rows[0].total);

    return res.status(200).json({
      success: true,
      message: "Restaurants retrieved successfully.",
      data: result.rows.map(addRatingEmoji),
      pagination: {
        limit: Number(limit),
        offset: Number(offset),
        total,
        hasMore: Number(offset) + Number(limit) < total
      }
    });

  } catch (error) {
    console.error("getAllRestaurants error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error retrieving restaurants."
    });
  }
};

// --------------------- GET RESTAURANT BY ID ---------------------
export const getRestaurantById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `SELECT * FROM restaurants WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Restaurant retrieved successfully.",
      data: addRatingEmoji(result.rows[0])
    });

  } catch (error) {
    console.error("getRestaurantById error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error retrieving restaurant."
    });
  }
};

// --------------------- CREATE RESTAURANT ---------------------
export const createRestaurant = async (req, res) => {
  try {
    const { name, address, latitude, longitude, rating = 0, total_reviews = 0, popularity_score = 0 } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Restaurant name is required."
      });
    }

    const result = await db.query(
      `INSERT INTO restaurants (name, address, latitude, longitude, rating, total_reviews, popularity_score)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [name, address || null, latitude, longitude, rating, total_reviews, popularity_score]
    );

    return res.status(201).json({
      success: true,
      message: "Restaurant created successfully.",
      data: addRatingEmoji(result.rows[0])
    });

  } catch (error) {
    console.error("createRestaurant error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error creating restaurant."
    });
  }
};

// --------------------- UPDATE RESTAURANT ---------------------
export const updateRestaurant = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, address, latitude, longitude, rating, total_reviews, popularity_score } = req.body;

    const updates = [];
    const values = [];
    let paramCount = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }
    if (address !== undefined) {
      updates.push(`address = $${paramCount++}`);
      values.push(address);
    }
    if (latitude !== undefined) {
      updates.push(`latitude = $${paramCount++}`);
      values.push(latitude);
    }
    if (longitude !== undefined) {
      updates.push(`longitude = $${paramCount++}`);
      values.push(longitude);
    }
    if (rating !== undefined) {
      updates.push(`rating = $${paramCount++}`);
      values.push(rating);
    }
    if (total_reviews !== undefined) {
      updates.push(`total_reviews = $${paramCount++}`);
      values.push(total_reviews);
    }
    if (popularity_score !== undefined) {
      updates.push(`popularity_score = $${paramCount++}`);
      values.push(popularity_score);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No fields to update."
      });
    }

    values.push(id);
    const query = `UPDATE restaurants SET ${updates.join(", ")} WHERE id = $${paramCount} RETURNING *`;

    const result = await db.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Restaurant updated successfully.",
      data: addRatingEmoji(result.rows[0])
    });

  } catch (error) {
    console.error("updateRestaurant error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error updating restaurant."
    });
  }
};

// --------------------- DELETE RESTAURANT ---------------------
export const deleteRestaurant = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `DELETE FROM restaurants WHERE id = $1 RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Restaurant deleted successfully.",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("deleteRestaurant error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error deleting restaurant."
    });
  }
};
