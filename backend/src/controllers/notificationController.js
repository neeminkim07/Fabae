import { query } from "../libs/db.js";

export const getNotifications = async (req, res) => {
  try {
    const before = req.query.before;
    if (before != null && (typeof before !== "string" || !/^\d{1,19}$/.test(before) || BigInt(before) > 9223372036854775807n)) {
      return res.status(400).json({ message: "Mốc thông báo không hợp lệ" });
    }
    const result = await query(
      `SELECT n.id, n.type, n.message, n.read_at, n.created_at,
              u.id AS actor_id, u.username AS actor_username,
              u.display_name AS actor_display_name, u.avatar_url AS actor_avatar_url
       FROM notifications n
       LEFT JOIN users u ON u.id = n.actor_id
       WHERE n.user_id = $1 AND ($2::bigint IS NULL OR n.id < $2)
       ORDER BY n.id DESC
       LIMIT 51`,
      [req.user._id, before ?? null],
    );
    const rows = result.rows.slice(0, 50);
    return res.status(200).json({
      nextCursor: result.rows.length > 50 ? String(rows[rows.length - 1].id) : null,
      notifications: rows.map((row) => ({
        _id: String(row.id),
        type: row.type,
        message: row.message,
        readAt: row.read_at,
        createdAt: row.created_at,
        actor: row.actor_id ? {
          _id: String(row.actor_id),
          username: row.actor_username,
          displayName: row.actor_display_name,
          avatarUrl: row.actor_avatar_url ?? null,
        } : null,
      })),
    });
  } catch (error) {
    console.error("Lỗi khi lấy thông báo", error);
    return res.status(500).json({ message: "Không thể tải thông báo" });
  }
};

export const markNotificationRead = async (req, res) => {
  const { id } = req.params;
  if (!/^\d{1,19}$/.test(id) || BigInt(id) > 9223372036854775807n) {
    return res.status(404).json({ message: "Không tìm thấy thông báo" });
  }
  try {
    const result = await query(
      "UPDATE notifications SET read_at = COALESCE(read_at, NOW()) WHERE id = $1 AND user_id = $2 RETURNING read_at",
      [id, req.user._id],
    );
    if (!result.rowCount) return res.status(404).json({ message: "Không tìm thấy thông báo" });
    return res.json({ readAt: result.rows[0].read_at });
  } catch (error) {
    console.error("Lỗi khi cập nhật thông báo", error);
    return res.status(500).json({ message: "Không thể cập nhật thông báo" });
  }
};

export const markNotificationsRead = async (req, res) => {
  try {
    const result = await query(
      `UPDATE notifications SET read_at = NOW()
       WHERE user_id = $1 AND read_at IS NULL RETURNING id`,
      [req.user._id],
    );
    return res.status(200).json({ updatedCount: result.rowCount });
  } catch (error) {
    console.error("Lỗi khi đánh dấu thông báo đã đọc", error);
    return res.status(500).json({ message: "Không thể cập nhật thông báo" });
  }
};
