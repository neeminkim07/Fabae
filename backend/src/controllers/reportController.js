import { query, withTransaction } from "../libs/db.js";
import { io } from "../socket/index.js";
import { getConversationById } from "../services/conversationService.js";

const validId = (id) => {
  const value = String(id ?? "");
  return /^\d{1,19}$/.test(value) && BigInt(value) > 0n && BigInt(value) <= 9223372036854775807n;
};

const reportReasons = new Set(["spam", "harassment", "inappropriate", "impersonation", "other"]);

export const createReport = async (req, res) => {
  const { targetType, targetId, reason, details = "" } = req.body ?? {};
  if (!(["message", "user"].includes(targetType)) || !validId(targetId)) {
    return res.status(400).json({ message: "Nội dung báo cáo không hợp lệ" });
  }
  if (!reportReasons.has(reason) || typeof details !== "string" || details.trim().length > 1000) {
    return res.status(400).json({ message: "Hãy chọn lý do hợp lệ và nhập mô tả tối đa 1.000 ký tự" });
  }

  try {
    if (targetType === "message") {
      const target = await query(
        `SELECT m.sender_id FROM messages m
         JOIN conversation_participants p ON p.conversation_id = m.conversation_id
         WHERE m.id = $1 AND p.user_id = $2`,
        [targetId, req.user._id],
      );
      if (!target.rowCount) return res.status(404).json({ message: "Không tìm thấy tin nhắn" });
      if (String(target.rows[0].sender_id) === req.user._id) {
        return res.status(400).json({ message: "Bạn không thể báo cáo tin nhắn của chính mình" });
      }
    } else {
      if (String(targetId) === req.user._id) return res.status(400).json({ message: "Bạn không thể tự báo cáo mình" });
      const target = await query("SELECT 1 FROM users WHERE id = $1", [targetId]);
      if (!target.rowCount) return res.status(404).json({ message: "Không tìm thấy người dùng" });
    }

    const created = await query(
      `INSERT INTO reports (reporter_id, target_type, target_message_id, target_user_id, reason, details)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, status, created_at`,
      [req.user._id, targetType, targetType === "message" ? targetId : null, targetType === "user" ? targetId : null, reason, details.trim()],
    );
    return res.status(201).json({ report: created.rows[0] });
  } catch (error) {
    console.error("Lỗi khi tạo báo cáo", error);
    return res.status(500).json({ message: "Không thể gửi báo cáo" });
  }
};

export const listReports = async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "open";
  if (!(["open", "resolved", "dismissed", "all"].includes(status))) {
    return res.status(400).json({ message: "Trạng thái báo cáo không hợp lệ" });
  }
  try {
    const result = await query(
      `SELECT r.id, r.target_type, r.target_message_id, r.target_user_id,
              r.reason, r.details, r.status, r.created_at, r.updated_at,
              reporter.username AS reporter_username,
              target_user.username AS target_username,
              target_user.display_name AS target_display_name,
              COALESCE(target_user.is_suspended, FALSE) AS target_is_suspended,
              message.content AS target_message_content,
              message.img_url IS NOT NULL AS target_has_image,
              message_sender.username AS message_sender_username
       FROM reports r
       JOIN users reporter ON reporter.id = r.reporter_id
       LEFT JOIN users target_user ON target_user.id = r.target_user_id
       LEFT JOIN messages message ON message.id = r.target_message_id
       LEFT JOIN users message_sender ON message_sender.id = message.sender_id
       WHERE ($1 = 'all' OR r.status = $1)
       ORDER BY r.created_at DESC LIMIT 100`,
      [status],
    );
    return res.status(200).json({ reports: result.rows.map((row) => ({
      _id: String(row.id),
      targetType: row.target_type,
      targetMessageId: row.target_message_id ? String(row.target_message_id) : null,
      targetUserId: row.target_user_id ? String(row.target_user_id) : null,
      reason: row.reason,
      details: row.details,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      reporterUsername: row.reporter_username,
      targetUsername: row.target_username,
      targetDisplayName: row.target_display_name,
      targetIsSuspended: row.target_is_suspended,
      targetMessageContent: row.target_message_content,
      targetHasImage: row.target_has_image,
      messageSenderUsername: row.message_sender_username,
    })) });
  } catch (error) {
    console.error("Lỗi khi lấy hàng đợi báo cáo", error);
    return res.status(500).json({ message: "Không thể lấy danh sách báo cáo" });
  }
};

export const reviewReport = async (req, res) => {
  const { reportId } = req.params;
  const { status, reason, action = status === "dismissed" ? "dismiss" : "resolve" } = req.body ?? {};
  if (!validId(reportId) || !["resolved", "dismissed"].includes(status)
    || !["resolve", "dismiss", "hide_message"].includes(action)
    || (status === "dismissed" && action !== "dismiss")
    || (status === "resolved" && action === "dismiss")) {
    return res.status(400).json({ message: "Quyết định xử lý báo cáo không hợp lệ" });
  }
  if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 1000) {
    return res.status(400).json({ message: "Nhập lý do xử lý (tối đa 1.000 ký tự)" });
  }

  try {
    const reviewed = await withTransaction(async (client) => {
      const selected = await client.query("SELECT id, status, target_type, target_message_id, target_user_id FROM reports WHERE id = $1 FOR UPDATE", [reportId]);
      const report = selected.rows[0];
      if (!report) return { result: "missing" };
      if (report.status !== "open") return { result: "already_reviewed" };
      let conversationId = null;
      let targetUserId = report.target_user_id ? String(report.target_user_id) : null;
      if (action === "hide_message") {
        if (!report.target_message_id) return { result: "wrong_target" };
        const hidden = await client.query(
          "UPDATE messages SET is_hidden = TRUE, updated_at = NOW() WHERE id = $1 RETURNING conversation_id, sender_id",
          [report.target_message_id],
        );
        if (!hidden.rows[0]) return { result: "missing" };
        conversationId = String(hidden.rows[0].conversation_id);
        targetUserId = String(hidden.rows[0].sender_id);
        await client.query(
          `UPDATE conversations SET last_message_content = 'Tin nhắn đã bị quản trị viên ẩn', updated_at = NOW()
           WHERE id = $1 AND last_message_id = $2`,
          [hidden.rows[0].conversation_id, report.target_message_id],
        );
      }
      await client.query(
        "UPDATE reports SET status = $1, updated_at = NOW() WHERE id = $2",
        [status, reportId],
      );
      await client.query(
        "INSERT INTO moderation_actions (report_id, moderator_id, action, reason) VALUES ($1, $2, $3, $4)",
        [reportId, req.user._id, action, reason.trim()],
      );
      const auditAction = action === "hide_message"
        ? "message_hidden"
        : status === "dismissed" ? "report_dismissed" : "report_resolved";
      await client.query(
        "INSERT INTO admin_audit_logs (moderator_id, report_id, target_user_id, action, reason) VALUES ($1, $2, $3, $4, $5)",
        [req.user._id, reportId, targetUserId, auditAction, reason.trim()],
      );
      return {
        result: "ok",
        conversationId,
        messageId: action === "hide_message" ? String(report.target_message_id) : null,
      };
    });
    if (reviewed.result === "missing") return res.status(404).json({ message: "Không tìm thấy báo cáo" });
    if (reviewed.result === "already_reviewed") return res.status(409).json({ message: "Báo cáo này đã được xử lý" });
    if (reviewed.result === "wrong_target") return res.status(400).json({ message: "Chỉ có thể ẩn tin nhắn được báo cáo" });
    if (reviewed.messageId && reviewed.conversationId) {
      const conversation = await getConversationById(reviewed.conversationId);
      if (conversation) io.to(`conversation:${reviewed.conversationId}`).emit("message-hidden", {
        conversationId: reviewed.conversationId,
        messageId: reviewed.messageId,
        conversation,
      });
    }
    return res.status(200).json({ message: "Đã lưu quyết định xử lý" });
  } catch (error) {
    console.error("Lỗi khi xử lý báo cáo", error);
    return res.status(500).json({ message: "Không thể xử lý báo cáo" });
  }
};
