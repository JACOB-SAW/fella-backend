import express from "express";
import {
	startConversation,
	getUserConversations,
	addMember,
	removeMember
} from "../controllers/conversationsController.js";
import {
	sendMessage,
	getMessages,
	sharePost
} from "../controllers/messagesController.js";
import { requireAuth, checkBan } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/conversations/start", requireAuth, checkBan, startConversation);
router.get("/conversations", requireAuth, getUserConversations);
router.post("/conversations/:conversationId/add-member", requireAuth, checkBan, addMember);
router.post("/conversations/:conversationId/remove-member", requireAuth, checkBan, removeMember);

router.post("/messages/send", requireAuth, checkBan, sendMessage);
router.get("/messages/:conversationId", requireAuth, getMessages);
router.post("/messages/share-post", requireAuth, checkBan, sharePost);

export default router;
