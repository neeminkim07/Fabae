import { query } from "../libs/db.js";
import { messageImageFilename, removePrivateImage } from "./imageStorage.js";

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
    const filename = messageImageFilename(message.img_url);
    if (!filename) {
      console.error("Bỏ qua dọn ảnh hết hạn có đường dẫn không hợp lệ", String(message.id));
      continue;
    }

    try {
      const stillUsed = await query(
        `SELECT 1 FROM messages WHERE img_url = ANY($1::text[])
         AND (image_expires_at IS NULL OR image_expires_at > NOW()) LIMIT 1`,
        [[`/api/messages/images/${filename}`, `/uploads/${filename}`]],
      );
      if (!stillUsed.rowCount) await removePrivateImage(filename);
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
