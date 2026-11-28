import jwt from "jsonwebtoken";
import { query } from "../libs/db.js";
import { mapUser } from "../utils/dbMappers.js";

export const socketAuthMiddleware = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Unauthorized - Token không tồn tại"));

    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    const result = await query("SELECT * FROM users WHERE id = $1", [decoded.userId]);
    if (!result.rows[0]) return next(new Error("User không tồn tại"));

    socket.user = mapUser(result.rows[0]);
    socket.user.id = socket.user._id;
    return next();
  } catch (error) {
    console.error("Lỗi khi verify JWT trong socketMiddleware", error);
    return next(new Error("Unauthorized"));
  }
};
