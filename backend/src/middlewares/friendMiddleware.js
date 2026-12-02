import { query } from "../libs/db.js";

const validId = (id) => {
  const value = String(id ?? "");
  return /^\d{1,19}$/.test(value) && BigInt(value) > 0n && BigInt(value) <= 9223372036854775807n;
};

export const checkFriendship = async (req, res, next) => {
  try {
    const me = req.user._id;
    const memberIds = req.body?.memberIds;
    const requestedIds = req.body?.recipientId
      ? [req.body.recipientId]
      : Array.isArray(memberIds) ? memberIds : [];

    if (!requestedIds.length || requestedIds.length > 50) {
      return res.status(400).json({ message: "Danh sách thành viên không hợp lệ (tối đa 50 người)" });
    }
    if (requestedIds.some((id) => !validId(id))) {
      return res.status(400).json({ message: "Cần cung cấp ID người nhận hợp lệ" });
    }
    if (requestedIds.some((id) => String(id) === me)) {
      return res.status(400).json({ message: "Không thể tự tạo cuộc trò chuyện với chính mình" });
    }
    const uniqueIds = [...new Set(requestedIds.map(String))];
    if (uniqueIds.length !== requestedIds.length) {
      return res.status(400).json({ message: "Danh sách thành viên bị trùng" });
    }

    for (const id of uniqueIds) {
      const blocked = await query(
        `SELECT 1 FROM blocked_users WHERE (blocker_id = $1 AND blocked_id = $2)
         OR (blocker_id = $2 AND blocked_id = $1)`, [me, id],
      );
      if (blocked.rowCount) return res.status(403).json({ message: "Không thể trò chuyện với người dùng này" });
      const result = await query(
        `SELECT 1 FROM friends
         WHERE user_a = LEAST($1::bigint, $2::bigint)
           AND user_b = GREATEST($1::bigint, $2::bigint)`,
        [me, id],
      );
      if (!result.rowCount) return res.status(403).json({ message: "Bạn chưa kết bạn với thành viên này" });
    }
    return next();
  } catch (error) {
    console.error("Lỗi khi kiểm tra mối quan hệ bạn bè:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const checkGroupMembership = async (req, res, next) => {
  try {
    const { conversationId } = req.body;
    if (!validId(conversationId)) return res.status(400).json({ message: "Conversation ID không hợp lệ" });

    const result = await query(
      `SELECT c.id FROM conversations c
       JOIN conversation_participants p ON p.conversation_id = c.id
       WHERE c.id = $1 AND c.type = 'group' AND p.user_id = $2`,
      [conversationId, req.user._id],
    );
    if (!result.rows[0]) return res.status(403).json({ message: "Bạn không ở trong group này." });

    req.conversation = { _id: String(result.rows[0].id) };
    return next();
  } catch (error) {
    console.error("Lỗi checkGroupMembership:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
