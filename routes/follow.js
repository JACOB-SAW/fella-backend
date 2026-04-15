import express from "express";
import { followUser, unfollowUser, isFollowing, getFollowCounts } from "../controllers/followController.js";
import { blockUser, unblockUser } from "../controllers/accountController.js";
import { requireAuth, checkBan } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/follow", requireAuth, checkBan, followUser);
router.post("/unfollow", requireAuth, checkBan, unfollowUser);
router.post("/block/:userId", requireAuth, checkBan, blockUser);
router.delete("/block/:userId", requireAuth, checkBan, unblockUser);
router.get("/status/:id", requireAuth, isFollowing);
router.get("/counts/:id", getFollowCounts);

export default router;