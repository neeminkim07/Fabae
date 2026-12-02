import jwt from "jsonwebtoken";
import { query } from "../libs/db.js";
import { mapUser } from "../utils/dbMappers.js";

export const protectedRoute = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Không tìm thấy access token" });

    let decodedUser;
    try {
      decodedUser = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    } catch {
      return res.status(403).json({ message: "Access token hết hạn hoặc không đúng" });
    }

    if (!/^\d+$/.test(String(decodedUser.sessionId ?? ""))) {
      return res.status(403).json({ message: "Phiên đăng nhập không hợp lệ" });
    }

    const result = await query(
      `SELECT u.* FROM users u
       JOIN sessions s ON s.user_id = u.id
       WHERE u.id = $1 AND s.id = $2 AND s.expires_at > NOW() AND u.is_suspended = FALSE`,
      [decodedUser.userId, decodedUser.sessionId],
    );
    if (!result.rows[0]) return res.status(403).json({ message: "Phiên đăng nhập đã bị thu hồi hoặc hết hạn" });

    req.user = mapUser(result.rows[0]);
    req.user.id = req.user._id;
    req.sessionId = String(decodedUser.sessionId);
    next();
  } catch (error) {
    console.error("Lỗi khi xác minh JWT trong authMiddleware", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const adminOnly = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Bạn không có quyền truy cập khu vực quản trị" });
  }
  return next();
};
