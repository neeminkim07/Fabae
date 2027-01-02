import { query, withTransaction } from "../libs/db.js";
import { createDirectConversation, getConversationById } from "../services/conversationService.js";
import { createAndUpdateMessage, emitNewMessage } from "../utils/messageHelper.js";
import { io } from "../socket/index.js";
import { randomUUID } from "node:crypto";
import { isImageFilename, messageImageFilename, readPrivateImage, removePrivateImage, sendPrivateImage, uploadPrivateImage } from "../services/imageStorage.js";
import { UploadedImageError, validateUploadedImage } from "../services/uploadedImageValidation.js";

const isMessageImageUrl = (value) => Boolean(messageImageFilename(value));
const allowedImageExpirySeconds = new Set([3600, 86400, 604800]);

const validateImageExpiry = (imgUrl, imageExpirySeconds) => {
  if (imageExpirySeconds == null) return null;
  if (!Number.isInteger(imageExpirySeconds) || !allowedImageExpirySeconds.has(imageExpirySeconds)) {
    return "Thời hạn ảnh không hợp lệ";
  }
  if (!imgUrl) return "Chỉ có thể chọn thời hạn khi gửi ảnh";
  return null;
};

export const uploadMessageImage = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Chọn ảnh JPEG, PNG, WebP hoặc GIF" });
  const conversationId = String(req.body.conversationId ?? "");
  if (!/^\d{1,19}$/.test(conversationId) || BigInt(conversationId) <= 0n || BigInt(conversationId) > 9223372036854775807n) {
    return res.status(400).json({ message: "Cần chọn cuộc trò chuyện hợp lệ để tải ảnh lên" });
  }
  try {
    const membership = await query(
      `SELECT 1 FROM conversation_participants p
       JOIN conversations c ON c.id = p.conversation_id
       WHERE p.conversation_id = $1 AND p.user_id = $2
         AND NOT (c.type = 'direct' AND EXISTS (
           SELECT 1 FROM blocked_users b
           WHERE (b.blocker_id = $2 AND b.blocked_id = CASE WHEN c.direct_user_a = $2 THEN c.direct_user_b ELSE c.direct_user_a END)
              OR (b.blocked_id = $2 AND b.blocker_id = CASE WHEN c.direct_user_a = $2 THEN c.direct_user_b ELSE c.direct_user_a END)
         ))`,
      [conversationId, req.user._id],
    );
    if (!membership.rowCount) return res.status(403).json({ message: "Bạn không thể tải ảnh lên cuộc trò chuyện này" });

    const extension = await validateUploadedImage(req.file);
    const filename = `${randomUUID()}${extension}`;
    await uploadPrivateImage(filename, req.file.buffer);
    return res.status(201).json({ imgUrl: `/api/messages/images/${filename}` });
  } catch (error) {
    if (error instanceof UploadedImageError) return res.status(error.status).json({ message: error.message });
    console.error("Lỗi khi lưu ảnh tin nhắn", error);
    return res.status(500).json({ message: "Không thể lưu ảnh" });
  }
};

export const getMessageImage = async (req, res) => {
  const { filename } = req.params;
  if (!isImageFilename(filename)) {
    return res.status(404).json({ message: "Không tìm thấy ảnh" });
  }
  const imageUrl = `/api/messages/images/${filename}`;
  const legacyImageUrl = `/uploads/${filename}`;
  try {
    const access = await query(
      `SELECT m.img_url FROM messages m
       JOIN conversation_participants p ON p.conversation_id = m.conversation_id
       WHERE m.img_url = ANY($1::text[]) AND p.user_id = $2 AND m.is_hidden = FALSE
         AND (m.image_expires_at IS NULL OR m.image_expires_at > NOW()) LIMIT 1`,
      [[imageUrl, legacyImageUrl], req.user._id],
    );
    if (!access.rowCount) return res.status(404).json({ message: "Không tìm thấy ảnh" });

    return sendPrivateImage(res, filename, await readPrivateImage(filename));
  } catch (error) {
    if (error.code === "ENOENT") return res.status(404).json({ message: "Không tìm thấy ảnh" });
    console.error("Lỗi khi tải ảnh tin nhắn", error);
    return res.status(500).json({ message: "Không thể tải ảnh" });
  }
};

const validMessageId = (id) => /^\d{1,19}$/.test(String(id ?? "")) && BigInt(id) > 0n && BigInt(id) <= 9223372036854775807n;
const validateReply = async (id, conversationId) => {
  if (id == null) return true;
  if (!validMessageId(id)) return false;
  const result = await query("SELECT 1 FROM messages WHERE id = $1 AND conversation_id = $2 AND is_hidden = FALSE", [id, conversationId]);
  return Boolean(result.rowCount);
};

export const sendDirectMessage = async (req, res) => {
  try {
    const { recipientId, content, conversationId, imgUrl, imageExpirySeconds, replyToMessageId } = req.body ?? {};
    const senderId = req.user._id;
    if (content != null && typeof content !== "string") return res.status(400).json({ message: "Nội dung tin nhắn phải là văn bản" });
    if ((content?.trim().length ?? 0) > 10_000) return res.status(400).json({ message: "Tin nhắn tối đa 10.000 ký tự" });
    if (!content?.trim() && !imgUrl) return res.status(400).json({ message: "Tin nhắn cần có nội dung hoặc hình ảnh" });
    if (imgUrl && !isMessageImageUrl(imgUrl)) return res.status(400).json({ message: "Đường dẫn ảnh tin nhắn không hợp lệ" });
    const expiryError = validateImageExpiry(imgUrl, imageExpirySeconds);
    if (expiryError) return res.status(400).json({ message: expiryError });

    let activeConversationId = conversationId;
    if (activeConversationId) {
      const result = await query(
        `SELECT c.type, COUNT(p.user_id)::int AS total,
           COUNT(*) FILTER (WHERE p.user_id = ANY($2::bigint[]))::int AS matching
         FROM conversations c LEFT JOIN conversation_participants p ON p.conversation_id = c.id
         WHERE c.id = $1 GROUP BY c.id`,
        [activeConversationId, [senderId, String(recipientId)]],
      );
      const row = result.rows[0];
      if (!row || row.type !== "direct" || row.total !== 2 || row.matching !== 2) {
        return res.status(403).json({ message: "Bạn không thuộc cuộc trò chuyện này" });
      }
    } else {
      activeConversationId = await createDirectConversation(senderId, String(recipientId));
    }

    if (!await validateReply(replyToMessageId, activeConversationId)) return res.status(400).json({ message: "Tin nhắn trả lời không thuộc cuộc trò chuyện này" });
    const result = await createAndUpdateMessage({
      conversationId: activeConversationId,
      replyToMessageId: replyToMessageId ?? null,
      senderId,
      content: content?.trim() || null,
      imgUrl: imgUrl ?? null,
      imageExpirySeconds: imageExpirySeconds ?? null,
    });
    emitNewMessage(io, result.message, result.conversation);
    return res.status(201).json({ message: result.message });
  } catch (error) {
    console.error("Lỗi khi gửi tin nhắn trực tiếp:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const sendGroupMessage = async (req, res) => {
  try {
    const { content, imgUrl, imageExpirySeconds, replyToMessageId } = req.body ?? {};
    if (content != null && typeof content !== "string") return res.status(400).json({ message: "Nội dung tin nhắn phải là văn bản" });
    if ((content?.trim().length ?? 0) > 10_000) return res.status(400).json({ message: "Tin nhắn tối đa 10.000 ký tự" });
    if (!content?.trim() && !imgUrl) return res.status(400).json({ message: "Tin nhắn cần có nội dung hoặc hình ảnh" });
    if (imgUrl && !isMessageImageUrl(imgUrl)) return res.status(400).json({ message: "Đường dẫn ảnh tin nhắn không hợp lệ" });
    const expiryError = validateImageExpiry(imgUrl, imageExpirySeconds);
    if (expiryError) return res.status(400).json({ message: expiryError });

    if (!await validateReply(replyToMessageId, req.conversation._id)) return res.status(400).json({ message: "Tin nhắn trả lời không thuộc cuộc trò chuyện này" });
    const result = await createAndUpdateMessage({
      conversationId: req.conversation._id,
      replyToMessageId: replyToMessageId ?? null,
      senderId: req.user._id,
      content: content?.trim() || null,
      imgUrl: imgUrl ?? null,
      imageExpirySeconds: imageExpirySeconds ?? null,
    });
    emitNewMessage(io, result.message, result.conversation);
    return res.status(201).json({ message: result.message });
  } catch (error) {
    console.error("Lỗi khi gửi tin nhắn nhóm", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const forwardMessage = async (req, res) => {
  const { messageId, conversationId } = req.body ?? {};
  const userId = req.user._id;
  if (!validMessageId(messageId) || !validMessageId(conversationId)) {
    return res.status(400).json({ message: "ID tin nhắn hoặc cuộc trò chuyện không hợp lệ" });
  }
  try {
    const source = await query(
      `SELECT m.* FROM messages m
       JOIN conversation_participants p ON p.conversation_id = m.conversation_id AND p.user_id = $2
       JOIN conversations c ON c.id = m.conversation_id
       WHERE m.id = $1 AND m.is_hidden = FALSE AND NOT (c.type = 'direct' AND EXISTS (
         SELECT 1 FROM blocked_users b
         WHERE (b.blocker_id = $2 AND b.blocked_id = CASE WHEN c.direct_user_a = $2 THEN c.direct_user_b ELSE c.direct_user_a END)
            OR (b.blocked_id = $2 AND b.blocker_id = CASE WHEN c.direct_user_a = $2 THEN c.direct_user_b ELSE c.direct_user_a END)
       ))`, [messageId, userId],
    );
    if (!source.rowCount) return res.status(404).json({ message: "Không tìm thấy tin nhắn khả dụng" });
    const original = source.rows[0];
    if (original.img_url && original.image_expires_at && new Date(original.image_expires_at) <= new Date()) {
      return res.status(400).json({ message: "Ảnh đã hết hạn" });
    }
    const destination = await query(
      `SELECT c.* FROM conversations c JOIN conversation_participants p ON p.conversation_id = c.id
       WHERE c.id = $1 AND p.user_id = $2`, [conversationId, userId],
    );
    if (!destination.rowCount) return res.status(403).json({ message: "Bạn không thuộc cuộc trò chuyện nhận" });
    const convo = destination.rows[0];
    if (convo.type === "direct") {
      const other = String(convo.direct_user_a) === String(userId) ? convo.direct_user_b : convo.direct_user_a;
      const allowed = await query(
        `SELECT 1 FROM friends WHERE user_a = LEAST($1::bigint, $2::bigint)
         AND user_b = GREATEST($1::bigint, $2::bigint)
         AND NOT EXISTS (SELECT 1 FROM blocked_users WHERE
          (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1))`, [userId, other],
      );
      if (!allowed.rowCount) return res.status(403).json({ message: "Không thể gửi vào cuộc trò chuyện này" });
    }
    const content = original.content?.trim() || null;
    if (!content && !original.img_url) return res.status(400).json({ message: "Tin nhắn không có nội dung để chuyển tiếp" });
    const result = await createAndUpdateMessage({
      conversationId, senderId: userId, content, imgUrl: original.img_url,
      imageExpiresAt: original.image_expires_at, isForwarded: true,
    });
    emitNewMessage(io, result.message, result.conversation);
    return res.status(201).json({ message: result.message });
  } catch (error) {
    console.error("Không chuyển tiếp được tin nhắn", error);
    return res.status(500).json({ message: "Không thể chuyển tiếp tin nhắn" });
  }
};

export const deleteMessage = async (req, res) => {
  const { conversationId, messageId } = req.params;
  const userId = req.user._id;
  if (!validMessageId(conversationId) || !validMessageId(messageId)) {
    return res.status(400).json({ message: "ID tin nhắn hoặc cuộc trò chuyện không hợp lệ" });
  }

  try {
    const result = await withTransaction(async (client) => {
      const selected = await client.query(
        `SELECT m.id, m.sender_id, m.sender_type, m.img_url
         FROM messages m
         JOIN conversation_participants p ON p.conversation_id = m.conversation_id AND p.user_id = $3
         WHERE m.id = $2 AND m.conversation_id = $1
         FOR UPDATE OF m`,
        [conversationId, messageId, userId],
      );
      const message = selected.rows[0];
      if (!message) return { status: 404, message: "Không tìm thấy tin nhắn" };
      if (message.sender_type !== "user" || String(message.sender_id) !== String(userId)) {
        return { status: 403, message: "Bạn chỉ có thể xóa tin nhắn của mình" };
      }
      await client.query(
        `UPDATE messages SET is_deleted = TRUE, content = NULL, img_url = NULL,
           image_expires_at = NULL, reply_story_id = NULL, is_story_reply = FALSE,
           reply_to_message_id = NULL, is_forwarded = FALSE, updated_at = NOW()
         WHERE id = $1`, [messageId],
      );
      const latest = await client.query(
        `SELECT id, content, sender_id, created_at,
           CASE WHEN is_deleted THEN 'Tin nhắn đã bị xóa'
                WHEN is_hidden THEN 'Tin nhắn đã bị quản trị viên ẩn'
                ELSE COALESCE(content, CASE WHEN img_url IS NOT NULL THEN '📷 Hình ảnh' END) END AS preview
         FROM messages WHERE conversation_id = $1
         ORDER BY created_at DESC, id DESC LIMIT 1`,
        [conversationId],
      );
      const latestMessage = latest.rows[0];
      await client.query(
        `UPDATE conversations SET last_message_id = $2, last_message_content = $3,
           last_message_sender_id = $4, last_message_at = $5, updated_at = NOW()
         WHERE id = $1 AND last_message_id = $6`,
        [conversationId, latestMessage?.id ?? null, latestMessage?.preview ?? null,
          latestMessage?.sender_id ?? null, latestMessage?.created_at ?? null, messageId],
      );
      return { status: 200, imageUrl: message.img_url, imageFilename: message.img_url ? messageImageFilename(message.img_url) : null };
    });
    if (result.status !== 200) return res.status(result.status).json({ message: result.message });

    const remainingImageReferences = result.imageUrl
      ? await query("SELECT 1 FROM messages WHERE img_url = $1 LIMIT 1", [result.imageUrl])
      : null;
    if (result.imageFilename && !remainingImageReferences?.rowCount) {
      void removePrivateImage(result.imageFilename).catch((error) => {
        console.error("Không thể gỡ ảnh đã xóa khỏi kho lưu trữ", error);
      });
    }
    const conversation = await getConversationById(conversationId);
    const payload = { conversationId: String(conversationId), messageId: String(messageId), conversation };
    const rooms = [`conversation:${conversationId}`, ...conversation.participants.map((participant) => `user:${participant._id}`)];
    let recipients = io.to(rooms[0]);
    for (const room of rooms.slice(1)) recipients = recipients.to(room);
    recipients.emit("message-deleted", payload);
    return res.status(200).json(payload);
  } catch (error) {
    console.error("Lỗi khi xóa tin nhắn", error);
    return res.status(500).json({ message: "Không thể xóa tin nhắn lúc này" });
  }
};
