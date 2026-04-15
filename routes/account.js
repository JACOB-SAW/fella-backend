import express from "express";
import { updatePrivacy, updateProfile } from "../controllers/accountController.js";
import { requireAuth, checkBan } from "../middleware/authMiddleware.js";

const router = express.Router();

router.patch("/privacy", requireAuth, checkBan, updatePrivacy);
router.patch("/update", requireAuth, checkBan, updateProfile);

export default router;