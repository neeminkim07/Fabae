import { randomUUID } from "node:crypto";
import path from "node:path";
import { query } from "../libs/db.js";
import { canViewStorySql } from "./storyController.js";
import { isImageFilename, messageImageFilename, readPrivateImage, removePrivateImage, sendPrivateImage, uploadPrivateImage } from "../services/imageStorage.js";
import {
  getMessageImageDimensions,
  getMessageImageExtension,
  hasAllowedMessageImageDimensions,
  hasValidImageSignature,
} from "../middlewares/messageImageUpload.js";

const validId = (id) => {
  const value = String(id ?? "");
  return /^\d{1,19}$/.test(value) && BigInt(value) > 0n && BigInt(value) <= 9223372036854775807n;
};

export const listLibraryItems = async (req, res) => {
  const sourceType = req.query.sourceType ?? "all";
  const dateRange = req.query.dateRange ?? "all";
  if (!['all', 'message', 'story', 'upload'].includes(sourceType)) {
    return res.status(400).json({ message: "Bộ lọc thư viện không hợp lệ" });
  }
  if (!['all', '7d', '30d'].includes(dateRange)) {
    return res.status(400).json({ message: "Bộ lọc ngày lưu không hợp lệ" });
  }
  try {
    const result = await query(
      `SELECT id, source_type, source_id, source_created_at, created_at
       FROM library_items WHERE user_id = $1 AND ($2 = 'all' OR source_type = $2)
         AND ($3 = 'all' OR ($3 = '7d' AND created_at >= NOW() - INTERVAL '7 days')
              OR ($3 = '30d' AND created_at >= NOW() - INTERVAL '30 days'))
       ORDER BY created_at DESC, id DESC LIMIT 100`,
      [req.user._id, sourceType, dateRange],
    );
    return res.status(200).json({ items: result.rows.map((row) => ({
      _id: String(row.id),
      sourceType: row.source_type,
      sourceId: row.source_id ? String(row.source_id) : null,
      sourceCreatedAt: row.source_created_at,
      savedAt: row.created_at,
    })) });
  } catch (error) {
    console.error("Lỗi khi lấy thư viện ảnh", error);
    return res.status(500).json({ message: "Không thể lấy thư viện ảnh" });
  }
};

export const uploadToLibrary = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Chọn ảnh JPEG, PNG, WebP hoặc GIF" });
  const extension = getMessageImageExtension(req.file.mimetype);
  if (!extension || !hasValidImageSignature(req.file.mimetype, req.file.buffer)) {
    return res.status(400).json({ message: "Định dạng ảnh không được hỗ trợ" });
  }
  const dimensions = getMessageImageDimensions(req.file.mimetype, req.file.buffer);
  if (!dimensions) return res.status(400).json({ message: "Ảnh không hợp lệ hoặc không đọc được kích thước" });
  if (!hasAllowedMessageImageDimensions(dimensions)) return res.status(413).json({ message: "Ảnh vượt giới hạn 25 triệu điểm ảnh" });

  try {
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

    const filename = `${randomUUID()}${extension}`;
    await uploadPrivateImage(filename, req.file.buffer);
    try {
      const inserted = await query(
        `INSERT INTO library_items (user_id, image_filename, source_type, source_id, source_created_at)
         VALUES ($1, $2, 'upload', NULL, NOW())
         RETURNING id, source_created_at, created_at`,
        [req.user._id, filename],
      );
      const row = inserted.rows[0];
      return res.status(201).json({ item: {
        _id: String(row.id), sourceType: "upload", sourceId: null,
        sourceCreatedAt: row.source_created_at, savedAt: row.created_at,
      } });
    } catch (error) {
      await removePrivateImage(filename).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    console.error("Lỗi khi tải ảnh riêng vào thư viện", error);
    return res.status(500).json({ message: "Không thể tải ảnh vào thư viện" });
  }
};

export const saveToLibrary = async (req, res) => {
  const { sourceType, sourceId } = req.body ?? {};
  if (!['message', 'story'].includes(sourceType) || !validId(sourceId)) {
    return res.status(400).json({ message: "Ảnh cần lưu không hợp lệ" });
  }
  try {
    let source;
    if (sourceType === "message") {
      const result = await query(
        `SELECT m.img_url, m.created_at FROM messages m
         JOIN conversation_participants p ON p.conversation_id = m.conversation_id
         WHERE m.id = $1 AND p.user_id = $2 AND m.is_hidden = FALSE
           AND m.img_url IS NOT NULL AND (m.image_expires_at IS NULL OR m.image_expires_at > NOW())`,
        [sourceId, req.user._id],
      );
      source = result.rows[0] && {
        filename: messageImageFilename(result.rows[0].img_url),
        createdAt: result.rows[0].created_at,
      };
    } else {
      const result = await query(
        `SELECT s.image_filename, s.created_at FROM stories s JOIN users u ON u.id = s.user_id
         WHERE s.id = $1 AND u.is_suspended = FALSE
           AND (${canViewStorySql})`,
        [sourceId, req.user._id],
      );
      source = result.rows[0] && { filename: result.rows[0].image_filename, createdAt: result.rows[0].created_at };
    }
    if (!source?.filename) return res.status(404).json({ message: "Không tìm thấy ảnh hoặc bạn không có quyền lưu ảnh này" });
    if (!isImageFilename(source.filename)) {
      return res.status(400).json({ message: "Định dạng ảnh này chưa thể lưu vào thư viện" });
    }

    const extension = path.extname(source.filename).toLowerCase();
    const filename = `${randomUUID()}${extension}`;
    await uploadPrivateImage(filename, await readPrivateImage(source.filename));
    try {
      const saved = await query(
        `INSERT INTO library_items (user_id, image_filename, source_type, source_id, source_created_at)
         VALUES ($1, $2, $3, $4, $5) RETURNING id, source_type, source_id, source_created_at, created_at`,
        [req.user._id, filename, sourceType, sourceId, source.createdAt],
      );
      const row = saved.rows[0];
      return res.status(201).json({ item: {
        _id: String(row.id), sourceType: row.source_type,
        sourceId: String(row.source_id), sourceCreatedAt: row.source_created_at,
        savedAt: row.created_at,
      } });
    } catch (error) {
      await removePrivateImage(filename).catch(() => undefined);
      if (error.code === "23505") return res.status(409).json({ message: "Ảnh này đã có trong thư viện" });
      throw error;
    }
  } catch (error) {
    if (error.code === "ENOENT") return res.status(404).json({ message: "Không tìm thấy tệp ảnh gốc" });
    console.error("Lỗi khi lưu ảnh vào thư viện", error);
    return res.status(500).json({ message: "Không thể lưu ảnh vào thư viện" });
  }
};

export const getLibraryImage = async (req, res) => {
  const { itemId } = req.params;
  if (!validId(itemId)) return res.status(404).json({ message: "Không tìm thấy ảnh" });
  try {
    const result = await query("SELECT image_filename FROM library_items WHERE id = $1 AND user_id = $2", [itemId, req.user._id]);
    const filename = result.rows[0]?.image_filename;
    if (!isImageFilename(filename)) {
      return res.status(404).json({ message: "Không tìm thấy ảnh" });
    }
    return sendPrivateImage(res, filename, await readPrivateImage(filename));
  } catch (error) {
    if (error.code === "ENOENT") return res.status(404).json({ message: "Không tìm thấy ảnh" });
    console.error("Lỗi khi tải ảnh trong thư viện", error);
    return res.status(500).json({ message: "Không thể tải ảnh" });
  }
};

export const deleteLibraryItem = async (req, res) => {
  const { itemId } = req.params;
  if (!validId(itemId)) return res.status(404).json({ message: "Không tìm thấy ảnh" });
  try {
    const result = await query("DELETE FROM library_items WHERE id = $1 AND user_id = $2 RETURNING image_filename", [itemId, req.user._id]);
    const filename = result.rows[0]?.image_filename;
    if (!filename) return res.status(404).json({ message: "Không tìm thấy ảnh" });
    await removePrivateImage(filename).catch((error) => {
      console.error("Không xóa được tệp ảnh thư viện", error);
    });
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi xóa ảnh trong thư viện", error);
    return res.status(500).json({ message: "Không thể xóa ảnh" });
  }
};
