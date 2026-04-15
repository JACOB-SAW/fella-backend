import express from "express";
import { requireAuth, checkBan } from "../middleware/authMiddleware.js";
import {
  getNearbyRestaurants,
  getAllRestaurants,
  getRestaurantById,
  createRestaurant,
  updateRestaurant,
  deleteRestaurant
} from "../controllers/restaurantController.js";

const router = express.Router();

// Get nearby restaurants
router.get("/nearby", getNearbyRestaurants);

// Get all restaurants
router.get("/", getAllRestaurants);

// Get restaurant by ID
router.get("/:id", getRestaurantById);

// Create restaurant
router.post("/", requireAuth, checkBan, createRestaurant);

// Update restaurant
router.put("/:id", requireAuth, checkBan, updateRestaurant);

// Delete restaurant
router.delete("/:id", requireAuth, checkBan, deleteRestaurant);

export default router;
