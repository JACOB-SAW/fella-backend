import express from "express";
import { addComment, deleteComment, reactToComment, getComments, getCommentCount } from "../controllers/commentController.js";
import { requireAuth, checkBan } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/add", requireAuth, checkBan, addComment);
router.delete("/delete/:id", requireAuth, checkBan, deleteComment);
router.post("/react", requireAuth, checkBan, reactToComment);
router.get("/post/:id", getComments);
router.get("/post/:id/count", getCommentCount);

export default router;