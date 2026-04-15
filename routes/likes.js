import express from "express";
import { likePost, unlikePost, getLikes, userLiked, getUserLikedPosts } from "../controllers/likeController.js";
import { requireAuth, checkBan } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/like", requireAuth, checkBan, likePost);
router.post("/unlike", requireAuth, checkBan, unlikePost);
router.get("/count/:id", getLikes);
router.get("/status/:id", requireAuth, userLiked);
router.get("/liked-posts", requireAuth, getUserLikedPosts);

export default router;