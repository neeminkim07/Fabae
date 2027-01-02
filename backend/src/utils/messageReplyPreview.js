import { query } from "../libs/db.js";

export const withReplyPreviews = async (rows, execute = query) => {
  const ids = [...new Set(rows.filter((row) => !row.is_hidden && !row.is_deleted && row.reply_to_message_id)
    .map((row) => String(row.reply_to_message_id)))];
  if (!ids.length) return rows;
  const result = await execute(
    `SELECT id, conversation_id, sender_id, content, img_url, image_expires_at, is_deleted
     FROM messages WHERE id = ANY($1::bigint[]) AND is_hidden = FALSE`, [ids],
  );
  const originals = new Map(result.rows.map((row) => [String(row.id), row]));
  return rows.map((row) => {
    const original = originals.get(String(row.reply_to_message_id));
    return { ...row, reply_preview: original && String(original.conversation_id) === String(row.conversation_id)
      ? {
        senderId: String(original.sender_id),
        content: original.is_deleted ? "Tin nhắn đã bị xóa" : original.content?.slice(0, 240) ?? null,
        hasImage: !original.is_deleted && Boolean(original.img_url && (!original.image_expires_at || new Date(original.image_expires_at) > new Date())),
      } : null };
  });
};
