import { Server } from "socket.io";
import http from "http";
import { isIP } from "node:net";
import express from "express";
import { socketAuthMiddleware } from "../middlewares/socketMiddleware.js";
import { consumeRateLimit } from "../middlewares/rateLimit.js";
import { getUserConversationsForSocketIO } from "../controllers/conversationController.js";
import { query } from "../libs/db.js";

const app = express();

const server = http.createServer(app);
const handshakeLimit = { limit: 30, windowMs: 60_000 };

const socketClientAddress = (req) => {
  const forwarded = req.headers["x-forwarded-for"];
  if (app.get("trust proxy") === 1 && typeof forwarded === "string") {
    const lastAddress = forwarded.split(",").at(-1).trim();
    if (isIP(lastAddress)) return lastAddress;
  }
  return req.socket.remoteAddress || "unknown";
};

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL,
    credentials: true,
  },
  allowRequest: (req, callback) => {
    const origin = req.headers.origin;
    if (origin && origin !== process.env.CLIENT_URL) {
      return callback("Nguồn kết nối không được phép", false);
    }

    // Limit new handshakes before Socket.IO checks the token or queries PostgreSQL.
    const key = `socket:handshake:${socketClientAddress(req)}`;
    const { allowed } = consumeRateLimit(key, handshakeLimit);
    if (!allowed) return callback("Quá nhiều yêu cầu kết nối. Vui lòng thử lại sau.", false);
    return callback(null, true);
  },
});

io.use(socketAuthMiddleware);

const onlineUsers = new Map(); // userId -> Map(socketId, visible)
const emitOnlineUsers = () => {
  const visibleUsers = [...onlineUsers.entries()]
    .filter(([, sockets]) => [...sockets.values()].some(Boolean))
    .map(([userId]) => userId);
  io.emit("online-users", visibleUsers);
};

io.on("connection", async (socket) => {
  const user = socket.user;

  socket.join(`session:${user.sessionId}`);
  const sessionRemainingMs = new Date(user.sessionExpiresAt).getTime() - Date.now();
  const sessionExpiryTimer = setTimeout(() => socket.disconnect(true), Math.max(0, sessionRemainingMs));

  // console.log(`${user.displayName} online với socket ${socket.id}`);

  const userSockets = onlineUsers.get(user._id) ?? new Map();
  userSockets.set(socket.id, Boolean(user.showOnlineStatus));
  onlineUsers.set(user._id, userSockets);
  emitOnlineUsers();

  const conversationIds = await getUserConversationsForSocketIO(user._id);
  conversationIds.forEach((id) => {
    socket.join(`conversation:${id}`);
  });

  socket.on("join-conversation", async (conversationId) => {
    if (typeof conversationId !== "string") return;
    if (!/^\d+$/.test(conversationId)) return;
    try {
      const isMember = await query(
        "SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2",
        [conversationId, user._id],
      );
      if (isMember.rowCount) socket.join(`conversation:${conversationId}`);
    } catch (error) {
      console.error("Lỗi kiểm tra thành viên socket", error);
    }
  });

  socket.join(`user:${user._id}`);

  socket.on("refresh-online-visibility", async () => {
    try {
      const result = await query("SELECT show_online_status FROM users WHERE id = $1", [user._id]);
      if (!result.rows[0]) return;
      const showOnline = Boolean(result.rows[0].show_online_status);
      const connectedSockets = onlineUsers.get(user._id);
      connectedSockets?.forEach((_visible, socketId) => connectedSockets.set(socketId, showOnline));
      emitOnlineUsers();
    } catch (error) {
      console.error("Lỗi cập nhật trạng thái online", error);
    }
  });

  socket.on("disconnect", () => {
    clearTimeout(sessionExpiryTimer);
    const connectedSockets = onlineUsers.get(user._id);
    connectedSockets?.delete(socket.id);
    if (!connectedSockets?.size) onlineUsers.delete(user._id);
    emitOnlineUsers();
    /* console.log(`socket disconnected: ${socket.id}`); */
  });
});

export { io, app, server };
