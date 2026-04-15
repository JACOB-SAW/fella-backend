import express from "express";
import { createPost, deletePost, editPost, archivePost, unarchivePost } from "../controllers/postController.js";
import { requireAuth, checkBan } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/create", requireAuth, checkBan, createPost);
router.put("/edit/:id", requireAuth, checkBan, editPost);
router.post("/archive/:post_id", requireAuth, checkBan, archivePost);
router.post("/unarchive/:post_id", requireAuth, checkBan, unarchivePost);
router.delete("/:post_id", requireAuth, checkBan, deletePost);

export default router;