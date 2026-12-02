import { query, withTransaction } from "../libs/db.js";
import { io } from "../socket/index.js";

const validId = (id) => {
  const value = String(id ?? "");
  return /^\d{1,19}$/.test(value) && BigInt(value) > 0n && BigInt(value) <= 9223372036854775807n;
};

export const getDashboardOverview = async (_req, res) => {
  try {
    const result = await query(
      `SELECT
         (SELECT COUNT(*) FROM users)::text AS total_users,
         (SELECT COUNT(*) FROM users WHERE is_suspended = FALSE)::text AS active_users,
         (SELECT COUNT(*) FROM users WHERE is_suspended = TRUE)::text AS suspended_users,
         (SELECT COUNT(*) FROM reports WHERE status = 'open')::text AS open_reports,
         (SELECT COUNT(*) FROM reports WHERE status = 'open' AND target_type = 'message')::text AS flagged_messages,
         (SELECT COUNT(*) FROM reports WHERE status = 'open' AND target_type = 'user')::text AS reported_users,
         (SELECT COUNT(*) FROM stories WHERE expires_at > NOW())::text AS active_stories`,
    );
    const row = result.rows[0];
    return res.status(200).json({ overview: {
      totalUsers: Number(row.total_users),
      activeUsers: Number(row.active_users),
      suspendedUsers: Number(row.suspended_users),
      openReports: Number(row.open_reports),
      flaggedMessages: Number(row.flagged_messages),
      reportedUsers: Number(row.reported_users),
      activeStories: Number(row.active_stories),
    } });
  } catch (error) {
    console.error("Lỗi khi lấy tổng quan quản trị", error);
    return res.status(500).json({ message: "Không thể lấy tổng quan quản trị" });
  }
};

export const searchAdminUsers = async (req, res) => {
  const search = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
  try {
    const result = await query(
      `SELECT id, username, display_name, role, is_suspended, created_at
       FROM users
       WHERE $1 = '' OR username ILIKE $2 OR display_name ILIKE $2
       ORDER BY created_at DESC, id DESC
       LIMIT 50`,
      [search, `%${search.replace(/[\\%_]/g, "\\$&")}%`],
    );
    return res.status(200).json({ users: result.rows.map((row) => ({
      _id: String(row.id),
      username: row.username,
      displayName: row.display_name,
      role: row.role,
      isSuspended: row.is_suspended,
      createdAt: row.created_at,
    })) });
  } catch (error) {
    console.error("Lỗi khi tìm tài khoản quản trị", error);
    return res.status(500).json({ message: "Không thể tìm tài khoản" });
  }
};

export const listAuditLogs = async (_req, res) => {
  try {
    const result = await query(
      `SELECT l.id, l.action, l.reason, l.created_at,
              moderator.username AS moderator_username,
              target.username AS target_username,
              r.id AS report_id
       FROM admin_audit_logs l
       LEFT JOIN users moderator ON moderator.id = l.moderator_id
       LEFT JOIN users target ON target.id = l.target_user_id
       LEFT JOIN reports r ON r.id = l.report_id
       ORDER BY l.created_at DESC, l.id DESC LIMIT 200`,
    );
    return res.status(200).json({ logs: result.rows.map((row) => ({
      _id: String(row.id),
      action: row.action,
      reason: row.reason,
      createdAt: row.created_at,
      moderatorUsername: row.moderator_username ?? "Tài khoản đã xóa",
      targetUsername: row.target_username,
      reportId: row.report_id ? String(row.report_id) : null,
    })) });
  } catch (error) {
    console.error("Lỗi khi lấy nhật ký quản trị", error);
    return res.status(500).json({ message: "Không thể lấy nhật ký quản trị" });
  }
};

export const setUserSuspension = async (req, res) => {
  const { userId } = req.params;
  const { suspended, reason } = req.body ?? {};
  if (!validId(userId) || typeof suspended !== "boolean") {
    return res.status(400).json({ message: "Trạng thái khóa tài khoản không hợp lệ" });
  }
  if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 1000) {
    return res.status(400).json({ message: "Nhập lý do (tối đa 1.000 ký tự)" });
  }
  if (String(userId) === req.user._id) {
    return res.status(400).json({ message: "Không thể khóa chính tài khoản quản trị đang đăng nhập" });
  }

  try {
    const result = await withTransaction(async (client) => {
      const selected = await client.query("SELECT id, username, role, is_suspended FROM users WHERE id = $1 FOR UPDATE", [userId]);
      const target = selected.rows[0];
      if (!target) return { result: "missing" };
      if (target.role === "admin") return { result: "admin" };
      if (target.is_suspended === suspended) return { result: "unchanged", username: target.username };

      await client.query("UPDATE users SET is_suspended = $1, updated_at = NOW() WHERE id = $2", [suspended, userId]);
      if (suspended) await client.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
      await client.query(
        "INSERT INTO admin_audit_logs (moderator_id, target_user_id, action, reason) VALUES ($1, $2, $3, $4)",
        [req.user._id, userId, suspended ? "account_locked" : "account_unlocked", reason.trim()],
      );
      return { result: "ok", username: target.username };
    });

    if (result.result === "missing") return res.status(404).json({ message: "Không tìm thấy tài khoản" });
    if (result.result === "admin") return res.status(400).json({ message: "Không thể khóa tài khoản quản trị" });
    if (result.result === "unchanged") return res.status(409).json({ message: "Tài khoản đã ở trạng thái này" });
    if (suspended) io.in(`user:${userId}`).disconnectSockets(true);
    return res.status(200).json({ message: suspended ? "Đã khóa tài khoản" : "Đã mở khóa tài khoản", username: result.username });
  } catch (error) {
    console.error("Lỗi khi cập nhật trạng thái tài khoản", error);
    return res.status(500).json({ message: "Không thể cập nhật trạng thái tài khoản" });
  }
};

