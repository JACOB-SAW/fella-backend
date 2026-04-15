// routes/admin.js
import express from "express";
import { requireAuth, requireAdmin } from "../middleware/authMiddleware.js";
import {
  deletePost,
  deleteComment,
  deleteRestaurant,
  deleteUser,
  banUser,
  unbanUser
} from "../controllers/adminController.js";

const router = express.Router();

// All admin routes require auth and admin role
router.use(requireAuth, requireAdmin);

// Delete endpoints
router.delete("/posts/:postId", deletePost);
router.delete("/comments/:commentId", deleteComment);
router.delete("/restaurants/:restaurantId", deleteRestaurant);
router.delete("/users/:userId", deleteUser);

// Ban/unban endpoints
router.post("/ban/:userId", banUser);
router.post("/unban/:userId", unbanUser);

export default router;
