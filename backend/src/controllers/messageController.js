import { query } from "../libs/db.js";
import { createDirectConversation } from "../services/conversationService.js";
import { createAndUpdateMessage, emitNewMessage } from "../utils/messageHelper.js";
import { io } from "../socket/index.js";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  getMessageImageDimensions,
  getMessageImageExtension,
  hasAllowedMessageImageDimensions,
  hasValidImageSignature,
  uploadsDirectory,
} from "../middlewares/messageImageUpload.js";

const isMessageImageUrl = (value) => typeof value === "string"
  && /^\/(?:api\/messages\/images|uploads)\/[\da-f-]{36}\.(?:jpg|png|webp|gif)$/i.test(value);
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
  const extension = getMessageImageExtension(req.file.mimetype);
  if (!extension || !hasValidImageSignature(req.file.mimetype, req.file.buffer)) {
    return res.status(400).json({ message: "Định dạng ảnh không được hỗ trợ" });
  }
  const dimensions = getMessageImageDimensions(req.file.mimetype, req.file.buffer);
  if (!dimensions) return res.status(400).json({ message: "Dữ liệu ảnh không hợp lệ hoặc không đọc được kích thước" });
  if (!hasAllowedMessageImageDimensions(dimensions)) {
    return res.status(413).json({ message: "Ảnh vượt giới hạn 25 triệu điểm ảnh" });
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

    const imageProcessorUrl = new URL(process.env.IMAGE_PROCESSOR_URL || "http://127.0.0.1:8001/process");
    imageProcessorUrl.pathname = "/validate";
    imageProcessorUrl.search = "";
    let validationResponse;
    try {
      validationResponse = await fetch(imageProcessorUrl, {
        method: "POST",
        headers: { "Content-Type": req.file.mimetype },
        body: req.file.buffer,
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      const timedOut = error.name === "TimeoutError" || error.name === "AbortError";
      return res.status(503).json({
        message: timedOut
          ? "Kiểm tra ảnh mất quá nhiều thời gian. Hãy thử ảnh nhỏ hơn."
          : "Không kết nối được dịch vụ Python/OpenCV. Hãy khởi động image_service trước khi gửi ảnh.",
      });
    }
    if (!validationResponse.ok) {
      const validationError = await validationResponse.json().catch(() => ({}));
      const status = validationResponse.status === 413 ? 413 : 400;
      return res.status(status).json({ message: validationError.message || "Ảnh bị hỏng hoặc không hợp lệ" });
    }

    await mkdir(uploadsDirectory, { recursive: true });
    const filename = `${randomUUID()}${extension}`;
    await writeFile(path.join(uploadsDirectory, filename), req.file.buffer, { flag: "wx" });
    return res.status(201).json({ imgUrl: `/api/messages/images/${filename}` });
  } catch (error) {
    console.error("Lỗi khi lưu ảnh tin nhắn", error);
    return res.status(500).json({ message: "Không thể lưu ảnh" });
  }
};

export const getMessageImage = async (req, res) => {
  const { filename } = req.params;
  if (!/^[\da-f-]{36}\.(?:jpg|png|webp|gif)$/i.test(filename)) {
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

    const extension = path.extname(filename).toLowerCase();
    const contentType = ({ ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" })[extension];
    const image = await readFile(path.join(uploadsDirectory, filename));
    res.set({
      "Content-Type": contentType,
      "Content-Length": image.length,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    });
    return res.status(200).send(image);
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
