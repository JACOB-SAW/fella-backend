import express from "express";
import { savePost, unsavePost, getSavedPosts } from "../controllers/saveController.js";
import { requireAuth, checkBan } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/save", requireAuth, checkBan, savePost);
router.post("/unsave", requireAuth, checkBan, unsavePost);
router.get("/list", requireAuth, getSavedPosts);

export default router;