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

    const result = await query("SELECT * FROM users WHERE id = $1", [decodedUser.userId]);
    if (!result.rows[0]) return res.status(404).json({ message: "Người dùng không tồn tại." });

    req.user = mapUser(result.rows[0]);
    req.user.id = req.user._id;
    next();
  } catch (error) {
    console.error("Lỗi khi xác minh JWT trong authMiddleware", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
