import { query } from "../libs/db.js";
import {
  createDirectConversation,
  createGroupConversation,
  getConversationById,
  getConversationIdsForUser,
} from "../services/conversationService.js";
import { mapMessage } from "../utils/dbMappers.js";
import { withReplyPreviews } from "../utils/messageReplyPreview.js";
import { io } from "../socket/index.js";

const validId = (id) => {
  const value = String(id ?? "");
  return /^\d{1,19}$/.test(value) && BigInt(value) > 0n && BigInt(value) <= 9223372036854775807n;
};

export const createConversation = async (req, res) => {
  try {
    const { type, name, memberIds } = req.body ?? {};
    const userId = req.user._id;
    if (!Array.isArray(memberIds)) {
      return res.status(400).json({ message: "Danh sách thành viên không hợp lệ" });
    }

    let conversationId;
    if (type === "direct") {
      if (memberIds.length !== 1 || !validId(memberIds[0])) {
        return res.status(400).json({ message: "Cuộc trò chuyện riêng cần đúng một thành viên hợp lệ" });
      }
      conversationId = await createDirectConversation(userId, String(memberIds[0]));
    } else if (type === "group") {
      const groupName = typeof name === "string" ? name.trim() : "";
      if (!groupName) return res.status(400).json({ message: "Tên nhóm không được để trống" });
      if (!memberIds.length || memberIds.some((memberId) => !validId(memberId))) {
        return res.status(400).json({ message: "Nhóm cần ít nhất một thành viên hợp lệ" });
      }
      conversationId = await createGroupConversation(userId, groupName, memberIds);
    } else {
      return res.status(400).json({ message: "Loại cuộc trò chuyện không hợp lệ" });
    }

    const conversation = await getConversationById(conversationId);
    conversation.participants.forEach((participant) => io.to(`user:${participant._id}`).emit("new-conversation", conversation));
    return res.status(201).json({ conversation });
  } catch (error) {
    console.error("Lỗi khi tạo conversation", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getConversations = async (req, res) => {
  try {
    const result = await query(
      `SELECT c.id, p.is_pinned,
         EXISTS (SELECT 1 FROM blocked_users b
           WHERE b.blocker_id = $1 AND b.blocked_id = CASE WHEN c.direct_user_a = $1 THEN c.direct_user_b ELSE c.direct_user_a END) AS blocked_by_me,
         EXISTS (SELECT 1 FROM blocked_users b
           WHERE (b.blocker_id = $1 AND b.blocked_id = CASE WHEN c.direct_user_a = $1 THEN c.direct_user_b ELSE c.direct_user_a END)
              OR (b.blocked_id = $1 AND b.blocker_id = CASE WHEN c.direct_user_a = $1 THEN c.direct_user_b ELSE c.direct_user_a END)) AS is_blocked
       FROM conversations c
       JOIN conversation_participants p ON p.conversation_id = c.id
       WHERE p.user_id = $1
       ORDER BY p.is_pinned DESC, c.last_message_at DESC NULLS LAST, c.updated_at DESC`,
      [req.user._id],
    );
    const conversations = await Promise.all(result.rows.map(async (row) => ({
      ...await getConversationById(String(row.id)),
      isPinned: row.is_pinned,
      isBlocked: row.is_blocked,
      blockedByMe: row.blocked_by_me,
    })));
    return res.status(200).json({ conversations });
  } catch (error) {
    console.error("Lỗi xảy ra khi lấy conversations", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const setConversationPinned = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { isPinned } = req.body ?? {};
    if (!validId(conversationId) || typeof isPinned !== "boolean") {
      return res.status(400).json({ message: "Thông tin ghim cuộc trò chuyện không hợp lệ" });
    }

    const result = await query(
      `UPDATE conversation_participants
       SET is_pinned = $3
       WHERE conversation_id = $1 AND user_id = $2
       RETURNING conversation_id`,
      [conversationId, req.user._id, isPinned],
    );
    if (!result.rowCount) return res.status(404).json({ message: "Không tìm thấy cuộc trò chuyện" });

    io.to(`user:${req.user._id}`).emit("conversation-pin-updated", {
      conversationId: String(conversationId),
      isPinned,
    });
    return res.status(200).json({ conversationId: String(conversationId), isPinned });
  } catch (error) {
    console.error("Lỗi khi ghim cuộc trò chuyện", error);
    return res.status(500).json({ message: "Không thể cập nhật trạng thái ghim" });
  }
};

export const searchConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const search = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 120) : "";
    if (!validId(conversationId) || search.length < 2) {
      return res.status(400).json({ message: "Nhập ít nhất 2 ký tự để tìm tin nhắn" });
    }

    const membership = await query(
      `SELECT c.type, c.direct_user_a, c.direct_user_b
       FROM conversations c
       JOIN conversation_participants p ON p.conversation_id = c.id
       WHERE c.id = $1 AND p.user_id = $2`,
      [conversationId, req.user._id],
    );
    const conversation = membership.rows[0];
    if (!conversation) return res.status(404).json({ message: "Không tìm thấy cuộc trò chuyện" });

    const result = await query(
      `SELECT m.*, u.display_name AS sender_display_name
       FROM messages m LEFT JOIN users u ON u.id = m.sender_id
      WHERE m.conversation_id = $1 AND m.is_hidden = FALSE AND m.is_deleted = FALSE
         AND m.content IS NOT NULL
         AND POSITION(LOWER($2) IN LOWER(m.content)) > 0
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT 30`,
      [conversationId, search],
    );
    return res.status(200).json({
      messages: result.rows.map((row) => ({
        ...mapMessage(row),
        senderDisplayName: row.sender_display_name ?? (row.sender_type === "ai" ? "Fabae AI" : "Bạn bè"),
      })),
    });
  } catch (error) {
    console.error("Lỗi khi tìm tin nhắn trong cuộc trò chuyện", error);
    return res.status(500).json({ message: "Không thể tìm tin nhắn lúc này" });
  }
};

export const getConversationMedia = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!validId(conversationId)) return res.status(400).json({ message: "ID cuộc trò chuyện không hợp lệ" });

    const membership = await query(
      `SELECT c.type, c.direct_user_a, c.direct_user_b
       FROM conversations c
       JOIN conversation_participants p ON p.conversation_id = c.id
       WHERE c.id = $1 AND p.user_id = $2`,
      [conversationId, req.user._id],
    );
    const conversation = membership.rows[0];
    if (!conversation) return res.status(404).json({ message: "Không tìm thấy cuộc trò chuyện" });

    const result = await query(
      `SELECT m.*, u.display_name AS sender_display_name
       FROM messages m
       JOIN conversation_participants p ON p.conversation_id = m.conversation_id AND p.user_id = $2
       LEFT JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = $1 AND m.img_url IS NOT NULL AND m.is_hidden = FALSE AND m.is_deleted = FALSE
         AND (m.image_expires_at IS NULL OR m.image_expires_at > NOW())
       ORDER BY m.created_at DESC, m.id DESC LIMIT 18`,
      [conversationId, req.user._id],
    );
    return res.status(200).json({ images: result.rows.map((row) => ({
      ...mapMessage(row),
      senderDisplayName: row.sender_display_name ?? (row.sender_type === "ai" ? "Fabae AI" : "Bạn bè"),
    })) });
  } catch (error) {
    console.error("Lỗi khi lấy ảnh trong cuộc trò chuyện", error);
    return res.status(500).json({ message: "Không thể tải ảnh trong cuộc trò chuyện" });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!validId(conversationId)) return res.status(400).json({ message: "Conversation ID không hợp lệ" });

    const membership = await query(
      "SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2",
      [conversationId, req.user._id],
    );
    if (!membership.rowCount) return res.status(404).json({ message: "Không tìm thấy cuộc trò chuyện" });

    const rawLimit = typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : Number.NaN;
    const limit = Math.min(Math.max(rawLimit || 50, 1), 100);
    const aroundId = req.query.around;
    const cursor = req.query.cursor;
    if (aroundId) {
      if (!validId(aroundId)) return res.status(400).json({ message: "ID tin nhắn không hợp lệ" });
      const anchor = await query(
        "SELECT id, created_at FROM messages WHERE id = $1 AND conversation_id = $2",
        [aroundId, conversationId],
      );
      if (!anchor.rows[0]) return res.status(404).json({ message: "Không tìm thấy tin nhắn" });
      const aroundResult = await query(
        `SELECT * FROM messages
         WHERE conversation_id = $1 AND (created_at, id) <= ($2, $3)
         ORDER BY created_at DESC, id DESC LIMIT $4`,
        [conversationId, anchor.rows[0].created_at, anchor.rows[0].id, limit],
      );
      const aroundRows = aroundResult.rows;
      const aroundCursor = aroundRows.length === limit ? aroundRows[aroundRows.length - 1].created_at.toISOString() : null;
      const enriched = await withReplyPreviews(aroundRows.reverse());
      return res.status(200).json({ messages: enriched.map(mapMessage), nextCursor: aroundCursor });
    }
    if (cursor && (typeof cursor !== "string" || Number.isNaN(Date.parse(cursor)))) return res.status(400).json({ message: "Cursor không hợp lệ" });
    const result = cursor
      ? await query(
        `SELECT * FROM messages WHERE conversation_id = $1 AND created_at < $2
         ORDER BY created_at DESC, id DESC LIMIT $3`, [conversationId, cursor, limit + 1],
      )
      : await query(
        `SELECT * FROM messages WHERE conversation_id = $1
         ORDER BY created_at DESC, id DESC LIMIT $2`, [conversationId, limit + 1],
      );

    let rows = result.rows;
    let nextCursor = null;
    if (rows.length > limit) {
      nextCursor = rows[limit - 1].created_at.toISOString();
      rows = rows.slice(0, limit);
    }
    const enriched = await withReplyPreviews(rows.reverse());
    return res.status(200).json({ messages: enriched.map(mapMessage), nextCursor });
  } catch (error) {
    console.error("Lỗi xảy ra khi lấy messages", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getUserConversationsForSocketIO = getConversationIdsForUser;

export const markAsSeen = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!validId(conversationId)) return res.status(400).json({ message: "Conversation ID không hợp lệ" });

    const conversation = await getConversationById(conversationId);
    if (!conversation || !conversation.participants.some((p) => p._id === req.user._id)) {
      return res.status(404).json({ message: "Không tìm thấy cuộc trò chuyện" });
    }
    const blocked = await query(
      `SELECT 1 FROM conversations c JOIN blocked_users b
         ON (b.blocker_id = $2 AND b.blocked_id = CASE WHEN c.direct_user_a = $2 THEN c.direct_user_b ELSE c.direct_user_a END)
         OR (b.blocked_id = $2 AND b.blocker_id = CASE WHEN c.direct_user_a = $2 THEN c.direct_user_b ELSE c.direct_user_a END)
       WHERE c.id = $1 AND c.type = 'direct'`, [conversationId, req.user._id],
    );
    if (blocked.rowCount) return res.status(404).json({ message: "Không tìm thấy cuộc trò chuyện" });
    if (!conversation.lastMessage) return res.status(200).json({ message: "Không có tin nhắn để mark as seen" });
    if (conversation.lastMessage.sender._id === req.user._id) {
      return res.status(200).json({ message: "Sender không cần mark as seen" });
    }

    await query(
      `UPDATE conversations SET
         seen_by = CASE WHEN $2::bigint = ANY(seen_by) THEN seen_by ELSE array_append(seen_by, $2::bigint) END,
         unread_counts = jsonb_set(unread_counts, ARRAY[$2::text], '0'::jsonb, true),
         updated_at = NOW()
       WHERE id = $1`,
      [conversationId, req.user._id],
    );
    const updated = await getConversationById(conversationId);
    io.to(`conversation:${conversationId}`).emit("read-message", {
      conversation: updated,
      lastMessage: {
        _id: updated.lastMessage._id,
        content: updated.lastMessage.content,
        createdAt: updated.lastMessage.createdAt,
        sender: updated.lastMessage.sender,
      },
    });
    return res.status(200).json({
      message: "Marked as seen",
      seenBy: updated.seenBy,
      myUnreadCount: updated.unreadCounts[req.user._id] ?? 0,
    });
  } catch (error) {
    console.error("Lỗi khi mark as seen", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
