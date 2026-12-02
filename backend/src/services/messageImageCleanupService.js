import { unlink } from "node:fs/promises";
import path from "node:path";
import { query } from "../libs/db.js";
import { uploadsDirectory } from "../middlewares/messageImageUpload.js";

const localImageFilename = (url) => {
  if (typeof url !== "string") return null;
  const match = url.match(/^\/(?:api\/messages\/images|uploads)\/([\da-f-]{36}\.(?:jpg|png|webp|gif))$/i);
  return match?.[1] ?? null;
};

export const cleanupExpiredMessageImages = async () => {
  const expired = await query(
    `SELECT id, conversation_id, content, img_url
     FROM messages
     WHERE img_url IS NOT NULL AND image_expires_at <= NOW()
     ORDER BY image_expires_at, id
     LIMIT 200`,
  );

  let cleaned = 0;
  for (const message of expired.rows) {
    const filename = localImageFilename(message.img_url);
    if (!filename) {
      console.error("Bỏ qua dọn ảnh hết hạn có đường dẫn không hợp lệ", String(message.id));
      continue;
    }

    try {
      await unlink(path.join(uploadsDirectory, filename)).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
      const updated = await query(
        `UPDATE messages SET img_url = NULL, updated_at = NOW()
         WHERE id = $1 AND img_url = $2 AND image_expires_at <= NOW()
         RETURNING id`,
        [message.id, message.img_url],
      );
      if (!updated.rowCount) continue;

      await query(
        `UPDATE conversations c SET last_message_content = COALESCE(NULLIF(BTRIM(m.content), ''), 'Ảnh đã hết hạn')
         FROM messages m WHERE m.id = $1 AND c.last_message_id = m.id`,
        [message.id],
      );
      cleaned += 1;
    } catch (error) {
      console.error(`Không dọn được ảnh tin nhắn hết hạn ${message.id}`, error);
    }
  }
  return cleaned;
};
