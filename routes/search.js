import express from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import { searchAll, getSearchSuggestions, search } from "../controllers/searchController.js";

const router = express.Router();

router.get("/", requireAuth, searchAll);
router.get("/suggestions", requireAuth, getSearchSuggestions);
router.get("/query", requireAuth, search);

export default router;