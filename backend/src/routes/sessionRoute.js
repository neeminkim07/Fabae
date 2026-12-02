import express from "express";
import { query } from "../libs/db.js";
import { io } from "../socket/index.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const result = await query(
      `SELECT id, created_at, updated_at, expires_at
       FROM sessions WHERE user_id = $1 AND expires_at > NOW()
       ORDER BY updated_at DESC`,
      [req.user.id],
    );
    return res.json(result.rows.map((session) => ({
      id: String(session.id),
      createdAt: session.created_at,
      lastActiveAt: session.updated_at,
      expiresAt: session.expires_at,
      current: String(session.id) === req.sessionId,
    })));
  } catch (error) {
    console.error("Lỗi khi lấy danh sách phiên", error);
    return res.status(500).json({ message: "Không thể tải danh sách phiên" });
  }
});

router.delete("/:sessionId", async (req, res) => {
  const { sessionId } = req.params;
  if (!/^\d+$/.test(sessionId)) return res.status(400).json({ message: "Phiên không hợp lệ" });
  if (sessionId === req.sessionId) return res.status(400).json({ message: "Không thể đăng xuất phiên hiện tại tại đây" });

  try {
    const result = await query(
      "DELETE FROM sessions WHERE id = $1 AND user_id = $2 RETURNING id",
      [sessionId, req.user.id],
    );
    if (!result.rowCount) return res.status(404).json({ message: "Không tìm thấy phiên" });
    io.in(`session:${sessionId}`).disconnectSockets(true);
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi thu hồi phiên", error);
    return res.status(500).json({ message: "Không thể đăng xuất phiên này" });
  }
});

export default router;
