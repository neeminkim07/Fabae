import jwt from "jsonwebtoken";
import { query } from "../libs/db.js";
import { mapUser } from "../utils/dbMappers.js";

export const socketAuthMiddleware = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Unauthorized - Token không tồn tại"));

    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    if (!/^\d+$/.test(String(decoded.sessionId ?? ""))) {
      return next(new Error("Unauthorized - Session không hợp lệ"));
    }

    const result = await query(
      `SELECT u.*, s.expires_at AS session_expires_at FROM users u
       JOIN sessions s ON s.user_id = u.id
       WHERE u.id = $1 AND s.id = $2 AND s.expires_at > NOW() AND u.is_suspended = FALSE`,
      [decoded.userId, decoded.sessionId],
    );
    if (!result.rows[0]) return next(new Error("User không tồn tại"));

    socket.user = mapUser(result.rows[0]);
    socket.user.id = socket.user._id;
    socket.user.sessionId = String(decoded.sessionId);
    socket.user.sessionExpiresAt = result.rows[0].session_expires_at;
    socket.user.showOnlineStatus = result.rows[0].show_online_status;
    return next();
  } catch (error) {
    console.error("Lỗi khi verify JWT trong socketMiddleware", error);
    return next(new Error("Unauthorized"));
  }
};
