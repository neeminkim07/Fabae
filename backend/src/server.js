import express from "express";
import dotenv from "dotenv";
import { connectDB } from "./libs/db.js";
import authRoute from "./routes/authRoute.js";
import userRoute from "./routes/userRoute.js";
import friendRoute from "./routes/friendRoute.js";
import notificationRoute from "./routes/notificationRoute.js";
import pushRoute from "./routes/pushRoute.js";
import messageRoute from "./routes/messageRoute.js";
import conversationRoute from "./routes/conversationRoute.js";
import reportRoute from "./routes/reportRoute.js";
import adminRoute from "./routes/adminRoute.js";
import storyRoute from "./routes/storyRoute.js";
import libraryRoute from "./routes/libraryRoute.js";
import sessionRoute from "./routes/sessionRoute.js";
import { cleanupExpiredStories } from "./controllers/storyController.js";
import { cleanupExpiredMessageImages } from "./services/messageImageCleanupService.js";
import cookieParser from "cookie-parser";
import { protectedRoute } from "./middlewares/authMiddleware.js";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import fs from "fs";
import { app, server } from "./socket/index.js";
import { v2 as cloudinary } from "cloudinary";
import { avatarsDirectory } from "./middlewares/uploadMiddleware.js";

dotenv.config();

// const app = express();
const PORT = process.env.PORT || 5001;
app.disable("x-powered-by");

// middlewares
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use("/avatars", express.static(avatarsDirectory, {
  dotfiles: "deny",
  index: false,
  maxAge: "1y",
  immutable: true,
  setHeaders: (response) => {
    response.set("X-Content-Type-Options", "nosniff");
    response.set("Content-Security-Policy", "default-src 'none'; sandbox");
  },
}));

// CLOUDINARY Configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// swagger
const swaggerDocument = JSON.parse(fs.readFileSync("./src/swagger.json", "utf8"));

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.use((_req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-DNS-Prefetch-Control": "off",
    "X-Permitted-Cross-Domain-Policies": "none",
    "Permissions-Policy": "camera=(self), microphone=(self), geolocation=()",
  });
  if (process.env.NODE_ENV === "production" && _req.secure) {
    res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});
// public routes
app.use("/api/auth", authRoute);

// private routes
app.use(protectedRoute);
app.use("/api/users", userRoute);
app.use("/api/friends", friendRoute);
app.use("/api/notifications", notificationRoute);
app.use("/api/push", pushRoute);
app.use("/api/messages", messageRoute);
app.use("/api/conversations", conversationRoute);
app.use("/api/reports", reportRoute);
app.use("/api/admin", adminRoute);
app.use("/api/stories", storyRoute);
app.use("/api/library", libraryRoute);
app.use("/api/sessions", sessionRoute);

connectDB().then(() => {
  void cleanupExpiredStories().catch((error) => console.error("Không dọn được Story hết hạn", error));
  void cleanupExpiredMessageImages().catch((error) => console.error("Không dọn được ảnh tin nhắn hết hạn", error));
  const storyCleanupTimer = setInterval(() => {
    void cleanupExpiredStories().catch((error) => console.error("Không dọn được Story hết hạn", error));
  }, 60 * 60 * 1000);
  storyCleanupTimer.unref();
  const messageImageCleanupTimer = setInterval(() => {
    void cleanupExpiredMessageImages().catch((error) => console.error("Không dọn được ảnh tin nhắn hết hạn", error));
  }, 5 * 60 * 1000);
  messageImageCleanupTimer.unref();
  server.listen(PORT, () => {
    console.log(`server bắt đầu trên cổng ${PORT}`);
  });
}).catch((error) => {
  console.error("Không thể khởi động backend:", error.message);
  process.exit(1);
});
