import express from "express";
import { getFeed } from "../controllers/feedController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", requireAuth, getFeed);

export default router;