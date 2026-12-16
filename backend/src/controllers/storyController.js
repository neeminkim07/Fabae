import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { query, withTransaction } from "../libs/db.js";
import { io } from "../socket/index.js";
import { createDirectConversation } from "../services/conversationService.js";
import { createAndUpdateMessage, emitNewMessage } from "../utils/messageHelper.js";
import {
  getMessageImageDimensions,
  getMessageImageExtension,
  hasAllowedMessageImageDimensions,
  hasValidImageSignature,
  uploadsDirectory,
} from "../middlewares/messageImageUpload.js";

const validId = (id) => {
  const value = String(id ?? "");
  return /^\d{1,19}$/.test(value) && BigInt(value) > 0n && BigInt(value) <= 9223372036854775807n;
};

export const replyToStory = async (req, res) => {
  const { storyId } = req.params;
  const content = req.body?.content;
  if (!validId(storyId)) return res.status(404).json({ message: "Không tìm thấy Story" });
  if (typeof content !== "string" || !content.trim() || content.trim().length > 1000) {
    return res.status(400).json({ message: "Nhập câu trả lời tối đa 1.000 ký tự" });
  }
  try {
    const access = await query(
      `SELECT s.user_id FROM stories s JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND u.is_suspended = FALSE
         AND s.user_id <> $2 AND (${canViewStorySql})`,
      [storyId, req.user._id],
    );
    if (!access.rowCount) return res.status(404).json({ message: "Không thể trả lời Story này" });
    const ownerId = access.rows[0].user_id;
    const friendship = await query(
      `SELECT 1 FROM friends WHERE user_a = LEAST($1::bigint, $2::bigint)
       AND user_b = GREATEST($1::bigint, $2::bigint)
       AND NOT EXISTS (SELECT 1 FROM blocked_users WHERE
         (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1))`,
      [req.user._id, ownerId],
    );
    if (!friendship.rowCount) return res.status(403).json({ message: "Kết bạn trước khi gửi tin nhắn riêng" });
    const conversationId = await createDirectConversation(req.user._id, String(access.rows[0].user_id));
    const result = await createAndUpdateMessage({ conversationId, senderId: req.user._id, content: content.trim(), replyStoryId: storyId });
    emitNewMessage(io, result.message, result.conversation);
    return res.status(201).json({ message: result.message });
  } catch (error) {
    console.error("Lỗi khi trả lời Story", error);
    return res.status(500).json({ message: "Không thể gửi trả lời Story" });
  }
};

export const canViewStorySql = `
  s.user_id = $2 OR (
    u.story_visibility = 'friends'
    AND NOT EXISTS (SELECT 1 FROM blocked_users b WHERE
      (b.blocker_id = s.user_id AND b.blocked_id = $2) OR
      (b.blocked_id = s.user_id AND b.blocker_id = $2))
    AND (s.audience = 'everyone' OR
      (s.audience = 'selected' AND EXISTS (
        SELECT 1 FROM story_recipients r WHERE r.story_id = s.id AND r.user_id = $2
      )) OR
      (s.audience = 'friends' AND EXISTS (
        SELECT 1 FROM friends f WHERE f.user_a = LEAST(s.user_id, $2::bigint)
          AND f.user_b = GREATEST(s.user_id, $2::bigint)
      )))
  )`;

export const listStories = async (req, res) => {
  const cursor = req.query.cursor ?? null;
  if (cursor !== null && !validId(cursor)) return res.status(400).json({ message: "Cursor không hợp lệ" });
  try {
    const result = await query(
      `SELECT s.id, s.user_id, s.caption, s.audience, s.expires_at, s.created_at,
              u.username AS owner_username, u.display_name AS owner_display_name,
              u.avatar_url AS owner_avatar_url,
              s.user_id = $1 AS is_mine,
              EXISTS (SELECT 1 FROM story_views v WHERE v.story_id = s.id AND v.viewer_id = $1) AS is_viewed,
              (SELECT COUNT(*)::int FROM story_views v WHERE v.story_id = s.id) AS view_count
       FROM stories s JOIN users u ON u.id = s.user_id
       WHERE u.is_suspended = FALSE
         AND (${canViewStorySql.replaceAll("$2", "$1")})
         AND ($2::bigint IS NULL OR s.id < $2::bigint)
       ORDER BY s.id DESC LIMIT 101`,
      [req.user._id, cursor],
    );
    const rows = result.rows.slice(0, 100);
    return res.status(200).json({ nextCursor: result.rows.length > 100 ? String(rows[rows.length - 1].id) : null, stories: rows.map((row) => ({
      _id: String(row.id),
      userId: String(row.user_id),
      ownerUsername: row.owner_username,
      ownerDisplayName: row.owner_display_name,
      ownerAvatarUrl: row.owner_avatar_url ?? null,
      caption: row.caption,
      audience: row.audience,
      expiresAt: row.expires_at,
      createdAt: row.created_at,
      isMine: row.is_mine,
      isViewed: row.is_viewed,
      viewCount: row.view_count,
    })) });
  } catch (error) {
    console.error("Lỗi khi lấy Story", error);
    return res.status(500).json({ message: "Không thể lấy danh sách Story" });
  }
};

export const createStory = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Chọn ảnh JPEG, PNG, WebP hoặc GIF" });
  const caption = req.body?.caption ?? "";
  const requestedAudience = req.body?.audience ?? "friends";
  if (typeof caption !== "string" || caption.trim().length > 300 || !["friends", "private", "everyone", "selected"].includes(requestedAudience)) {
    return res.status(400).json({ message: "Chú thích hoặc đối tượng xem Story không hợp lệ" });
  }
  let recipients = [];
  if (requestedAudience === "selected") {
    try {
      const parsed = JSON.parse(req.body.recipientIds ?? "[]");
      if (!Array.isArray(parsed)) throw new Error("Invalid recipients");
      recipients = [...new Set(parsed)];
    } catch {
      return res.status(400).json({ message: "Danh sách người xem không hợp lệ" });
    }
    if (!recipients.length || recipients.length > 20 || recipients.some((id) => typeof id !== "string" || !validId(id))) {
      return res.status(400).json({ message: "Chọn từ 1 đến 20 người bạn để chia sẻ" });
    }
  }

  const extension = getMessageImageExtension(req.file.mimetype);
  if (!extension || !hasValidImageSignature(req.file.mimetype, req.file.buffer)) {
    return res.status(400).json({ message: "Định dạng ảnh không được hỗ trợ" });
  }
  const dimensions = getMessageImageDimensions(req.file.mimetype, req.file.buffer);
  if (!dimensions) return res.status(400).json({ message: "Ảnh không hợp lệ hoặc không đọc được kích thước" });
  if (!hasAllowedMessageImageDimensions(dimensions)) return res.status(413).json({ message: "Ảnh vượt giới hạn 25 triệu điểm ảnh" });

  try {
    const ownerPrivacy = await query("SELECT story_visibility FROM users WHERE id = $1", [req.user._id]);
    if (ownerPrivacy.rows[0]?.story_visibility === "private" && requestedAudience !== "private") {
      return res.status(403).json({ message: "Tắt chế độ Story chỉ mình tôi trong cài đặt quyền riêng tư để chia sẻ." });
    }
    const audience = ownerPrivacy.rows[0]?.story_visibility === "private" ? "private" : requestedAudience;
    if (audience === "selected") {
      const allowed = await query(
        `SELECT CASE WHEN user_a = $1 THEN user_b ELSE user_a END AS id FROM friends
         WHERE (user_a = $1 OR user_b = $1)
           AND CASE WHEN user_a = $1 THEN user_b ELSE user_a END = ANY($2::bigint[])
           AND NOT EXISTS (SELECT 1 FROM blocked_users b WHERE
             (b.blocker_id = $1 AND b.blocked_id = CASE WHEN user_a = $1 THEN user_b ELSE user_a END) OR
             (b.blocked_id = $1 AND b.blocker_id = CASE WHEN user_a = $1 THEN user_b ELSE user_a END))`,
        [req.user._id, recipients],
      );
      if (allowed.rowCount !== recipients.length) return res.status(400).json({ message: "Chỉ có thể chọn bạn bè hiện tại" });
    }
    const processorUrl = new URL(process.env.IMAGE_PROCESSOR_URL || "http://127.0.0.1:8001/process");
    processorUrl.pathname = "/validate";
    processorUrl.search = "";
    let validation;
    try {
      validation = await fetch(processorUrl, {
        method: "POST",
        headers: { "Content-Type": req.file.mimetype },
        body: req.file.buffer,
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      const timedOut = error.name === "TimeoutError" || error.name === "AbortError";
      return res.status(503).json({ message: timedOut ? "Kiểm tra ảnh quá thời gian" : "Không kết nối được dịch vụ Python/OpenCV" });
    }
    if (!validation.ok) {
      const issue = await validation.json().catch(() => ({}));
      return res.status(validation.status === 413 ? 413 : 400).json({ message: issue.message || "Ảnh không hợp lệ" });
    }

    await mkdir(uploadsDirectory, { recursive: true });
    const filename = `${randomUUID()}${extension}`;
    const imagePath = path.join(uploadsDirectory, filename);
    await writeFile(imagePath, req.file.buffer, { flag: "wx" });
    try {
      const created = await withTransaction(async (client) => {
        const result = await client.query(
          `INSERT INTO stories (user_id, image_filename, caption, audience, expires_at)
           VALUES ($1, $2, $3, $4, NULL)
           RETURNING id, caption, audience, expires_at, created_at`,
          [req.user._id, filename, caption.trim(), audience],
        );
        if (audience === "selected") {
          await client.query(
            "INSERT INTO story_recipients (story_id, user_id) SELECT $1, unnest($2::bigint[])",
            [result.rows[0].id, recipients],
          );
        }
        return result;
      });
      const row = created.rows[0];
      if (audience !== "private") {
        void notifyStoryViewers(String(row.id), req.user).catch((error) => console.error("Không gửi được thông báo Story", error));
      }
      return res.status(201).json({ story: {
        _id: String(row.id), userId: req.user._id,
        ownerUsername: req.user.username, ownerDisplayName: req.user.displayName,
        ownerAvatarUrl: req.user.avatarUrl, caption: row.caption,
        audience: row.audience, expiresAt: row.expires_at,
        createdAt: row.created_at, isMine: true, isViewed: true, viewCount: 0,
      } });
    } catch (error) {
      await unlink(imagePath).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    console.error("Lỗi khi tạo Story", error);
    return res.status(500).json({ message: "Không thể tạo Story" });
  }
};

async function notifyStoryViewers(storyId, owner) {
  const result = await query(
    `INSERT INTO notifications (user_id, actor_id, type, message)
     SELECT u.id, s.user_id, 'story_new', $3
     FROM stories s JOIN users owner ON owner.id = s.user_id
     JOIN users u ON u.id <> s.user_id
     WHERE s.id = $1 AND s.user_id = $2 AND owner.story_visibility = 'friends'
       AND NOT u.is_suspended
       AND NOT EXISTS (SELECT 1 FROM blocked_users b WHERE
         (b.blocker_id = s.user_id AND b.blocked_id = u.id) OR
         (b.blocked_id = s.user_id AND b.blocker_id = u.id))
       AND (s.audience = 'everyone' OR
         (s.audience = 'selected' AND EXISTS (SELECT 1 FROM story_recipients r WHERE r.story_id = s.id AND r.user_id = u.id)) OR
         (s.audience = 'friends' AND EXISTS (SELECT 1 FROM friends f WHERE
           f.user_a = LEAST(s.user_id, u.id) AND f.user_b = GREATEST(s.user_id, u.id))))
     RETURNING id, user_id, type, message, read_at, created_at`,
    [storyId, owner._id, `${owner.displayName} vừa đăng ảnh`],
  );
  for (const row of result.rows) {
    const notification = {
      _id: String(row.id), type: row.type, message: row.message,
      readAt: row.read_at, createdAt: row.created_at,
      actor: { _id: owner._id, username: owner.username, displayName: owner.displayName, avatarUrl: owner.avatarUrl },
    };
    io.to(`user:${row.user_id}`).emit("story-created", { notification, storyId });
  }
}

export const getStoryImage = async (req, res) => {
  const { storyId } = req.params;
  if (!validId(storyId)) return res.status(404).json({ message: "Không tìm thấy Story" });
  try {
    const access = await query(
      `SELECT s.image_filename FROM stories s JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND u.is_suspended = FALSE
         AND (${canViewStorySql})`,
      [storyId, req.user._id],
    );
    const filename = access.rows[0]?.image_filename;
    if (!filename || !/^[\da-f-]{36}\.(?:jpg|png|webp|gif)$/i.test(filename)) {
      return res.status(404).json({ message: "Không tìm thấy Story" });
    }
    const contentType = ({ ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" })[path.extname(filename).toLowerCase()];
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
    if (error.code === "ENOENT") return res.status(404).json({ message: "Không tìm thấy Story" });
    console.error("Lỗi khi tải ảnh Story", error);
    return res.status(500).json({ message: "Không thể tải ảnh Story" });
  }
};

export const markStoryViewed = async (req, res) => {
  const { storyId } = req.params;
  if (!validId(storyId)) return res.status(404).json({ message: "Không tìm thấy Story" });
  try {
    const result = await query(
      `INSERT INTO story_views (story_id, viewer_id)
       SELECT s.id, $2 FROM stories s JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND u.is_suspended = FALSE
         AND (${canViewStorySql}) AND s.user_id <> $2
       ON CONFLICT (story_id, viewer_id) DO NOTHING`,
      [storyId, req.user._id],
    );
    const exists = result.rowCount || (await query(
      `SELECT 1 FROM stories s JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND u.is_suspended = FALSE AND (${canViewStorySql})`,
      [storyId, req.user._id],
    )).rowCount;
    if (!exists) return res.status(404).json({ message: "Không tìm thấy Story" });
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi đánh dấu Story đã xem", error);
    return res.status(500).json({ message: "Không thể cập nhật lượt xem Story" });
  }
};

export const deleteStory = async (req, res) => {
  const { storyId } = req.params;
  if (!validId(storyId)) return res.status(404).json({ message: "Không tìm thấy Story" });
  try {
    const removed = await query("DELETE FROM stories WHERE id = $1 AND user_id = $2 RETURNING image_filename", [storyId, req.user._id]);
    if (!removed.rows[0]) return res.status(404).json({ message: "Không tìm thấy Story của bạn" });
    await unlink(path.join(uploadsDirectory, removed.rows[0].image_filename)).catch((error) => {
      if (error.code !== "ENOENT") console.error("Không xóa được ảnh Story", error);
    });
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi xóa Story", error);
    return res.status(500).json({ message: "Không thể xóa Story" });
  }
};
