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
import { themeStoreCustomerRoute, themeImagesDirectory } from "./routes/themeStoreRoute.js";
import { cleanupExpiredMessageImages } from "./services/messageImageCleanupService.js";
import cookieParser from "cookie-parser";
import { protectedRoute } from "./middlewares/authMiddleware.js";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import fs from "fs";
import { app, server } from "./socket/index.js";
import { v2 as cloudinary } from "cloudinary";
import { avatarsDirectory } from "./middlewares/uploadMiddleware.js";
import aiRoute from "./routes/aiRoute.js";

dotenv.config();

const PORT = process.env.PORT || 5001;
app.disable("x-powered-by");
const trustedProxyHops = process.env.TRUST_PROXY_HOPS;
if (trustedProxyHops && !/^[01]$/.test(trustedProxyHops)) {
  throw new Error("TRUST_PROXY_HOPS phải là 0 hoặc 1.");
}
app.set("trust proxy", trustedProxyHops === "1" ? 1 : false);
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));

// middlewares
app.use(express.json());
app.use(cookieParser());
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
app.use("/theme-images", express.static(themeImagesDirectory));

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
// Keep session data and private API responses out of shared caches.
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoute);

// private routes
app.use(protectedRoute);
app.use("/api/users", userRoute);
app.use("/api/friends", friendRoute);
app.use("/api/notifications", notificationRoute);
app.use("/api/push", pushRoute);
app.use("/api/messages", messageRoute);
app.use("/api/conversations", conversationRoute);
app.use("/api/ai", aiRoute);
app.use("/api/reports", reportRoute);
app.use("/api/admin", adminRoute);
app.use("/api/stories", storyRoute);
app.use("/api/library", libraryRoute);
app.use("/api/sessions", sessionRoute);
app.use("/api/themes", themeStoreCustomerRoute);

connectDB().then(() => {
  void cleanupExpiredMessageImages().catch((error) => console.error("Không dọn được ảnh tin nhắn hết hạn", error));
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
