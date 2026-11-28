import { withTransaction } from "../libs/db.js";
import { getConversationById } from "../services/conversationService.js";
import { mapMessage } from "./dbMappers.js";

export const createAndUpdateMessage = async ({ conversationId, senderId, content, imgUrl = null }) => {
  const message = await withTransaction(async (client) => {
    const inserted = await client.query(
      `INSERT INTO messages (conversation_id, sender_id, content, img_url)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [conversationId, senderId, content, imgUrl],
    );
    const row = inserted.rows[0];
    await client.query(
      `UPDATE conversations c SET
         last_message_id = $2,
         last_message_content = $3,
         last_message_sender_id = $4,
         last_message_at = $5,
         seen_by = '{}',
         unread_counts = COALESCE((
           SELECT jsonb_object_agg(p.user_id::text,
             CASE WHEN p.user_id = $4 THEN 0
               ELSE COALESCE((c.unread_counts ->> p.user_id::text)::integer, 0) + 1 END)
           FROM conversation_participants p WHERE p.conversation_id = c.id
         ), '{}'::jsonb),
         updated_at = NOW()
       WHERE c.id = $1`,
      [conversationId, row.id, content, senderId, row.created_at],
    );
    return mapMessage(row);
  });

  const conversation = await getConversationById(conversationId);
  return { message, conversation };
};

export const emitNewMessage = (io, message, conversation) => {
  io.to(conversation._id).emit("new-message", {
    message,
    conversation: {
      _id: conversation._id,
      lastMessage: conversation.lastMessage,
      lastMessageAt: conversation.lastMessageAt,
    },
    unreadCounts: conversation.unreadCounts,
  });
};
