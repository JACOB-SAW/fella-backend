import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import authRoutes from "./routes/auth.js";
import postRoutes from "./routes/post.js";
import profileRoutes from "./routes/profile.js";
import accountRoutes from "./routes/account.js";
import saveRoutes from "./routes/save.js";
import feedRoutes from "./routes/feed.js";
import likeRoutes from "./routes/likes.js";
import followRoutes from "./routes/follow.js";
import commentRoutes from "./routes/comments.js";
import fellaRoutes from "./routes/fellaRoutes.js";
import searchRoutes from "./routes/search.js";
import restaurantRoutes from "./routes/restaurants.js";
import dmRoutes from "./routes/dmRoutes.js";
import adminRoutes from "./routes/admin.js";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.use("/auth", authRoutes);
app.use("/posts", postRoutes);
app.use("/profile", profileRoutes);
app.use("/account", accountRoutes);
app.use("/save", saveRoutes);
app.use("/feed", feedRoutes);
app.use("/likes", likeRoutes);
app.use("/follow", followRoutes);
app.use("/comments", commentRoutes);
app.use("/fellas", fellaRoutes);
app.use("/search", searchRoutes);
app.use("/restaurants", restaurantRoutes);
app.use("/dm", dmRoutes);
app.use("/admin", adminRoutes);

// Health check route
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});