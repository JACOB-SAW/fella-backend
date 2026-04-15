import express from "express";
import { requireAuth, checkBan } from "../middleware/authMiddleware.js";
import {
  createFellaPost,
  addFellaMedia,
  addFellaText,
  editFellaText,
  lockFellaPost,
  voteDeleteFellaPost,
  getFellaPost,
  getUserFellaPosts,
  archiveFellaPost,
  unarchiveFellaPost
} from "../controllers/fellaController.js";

const router = express.Router();

// CREATE FELLA POST
router.post("/create", requireAuth, checkBan, createFellaPost);

// ADD MEDIA
router.post("/add-media", requireAuth, checkBan, addFellaMedia);

// ADD TEXT ENTRY
router.post("/add-text", requireAuth, checkBan, addFellaText);

// EDIT TEXT ENTRY (5-minute window)
router.put("/edit-text/:id", requireAuth, checkBan, editFellaText);

// LOCK POST
router.post("/lock/:id", requireAuth, checkBan, lockFellaPost);

// DELETE VOTING
router.post("/vote-delete/:id", requireAuth, checkBan, voteDeleteFellaPost);

// ARCHIVE/UNARCHIVE
router.post("/archive/:fella_post_id", requireAuth, checkBan, archiveFellaPost);
router.post("/unarchive/:fella_post_id", requireAuth, checkBan, unarchiveFellaPost);

// GET SINGLE FELLA POST
router.get("/:id", requireAuth, getFellaPost);

// GET ALL FELLA POSTS FOR A USER
router.get("/user/:userId", requireAuth, getUserFellaPosts);

export default router;