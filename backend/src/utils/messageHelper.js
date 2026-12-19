import { withTransaction } from "../libs/db.js";
import { getConversationById } from "../services/conversationService.js";
import { sendPushToUser } from "../services/pushService.js";
import { mapMessage } from "./dbMappers.js";
import { withReplyPreviews } from "./messageReplyPreview.js";

export const createAndUpdateMessage = async ({ conversationId, senderId, content, imgUrl = null, imageExpirySeconds = null, replyStoryId = null, replyToMessageId = null, isForwarded = false, imageExpiresAt = null }) => {
  const message = await withTransaction(async (client) => {
    const inserted = await client.query(
      `INSERT INTO messages (conversation_id, sender_id, sender_type, content, img_url, image_expires_at, reply_story_id, is_story_reply, reply_to_message_id, is_forwarded)
       VALUES ($1, $2, 'user', $3, $4,
         CASE WHEN $9::timestamptz IS NOT NULL THEN $9::timestamptz WHEN $5::integer IS NULL THEN NULL
           ELSE NOW() + ($5::integer * INTERVAL '1 second') END
       , $6, $6::bigint IS NOT NULL, $7, $8) RETURNING *`,
      [conversationId, senderId, content, imgUrl, imageExpirySeconds, replyStoryId, replyToMessageId, isForwarded, imageExpiresAt],
    );
    const row = inserted.rows[0];
    const conversationPreview = content?.trim() || (imgUrl ? "📷 Hình ảnh" : null);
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
      [conversationId, row.id, conversationPreview, senderId, row.created_at],
    );
    const [enriched] = await withReplyPreviews([row], client.query.bind(client));
    return mapMessage(enriched);
  });

  const conversation = await getConversationById(conversationId);
  return { message, conversation };
};

export const createAIMessage = async (conversationId, content) => {
  const message = await withTransaction(async (client) => {
    const inserted = await client.query(
      `INSERT INTO messages (conversation_id, sender_id, sender_type, content)
       VALUES ($1, NULL, 'ai', $2) RETURNING *`, [conversationId, content],
    );
    const row = inserted.rows[0];
    await client.query(
      `UPDATE conversations c SET last_message_id=$2, last_message_content=$3,
         last_message_sender_id=NULL, last_message_at=$4, seen_by='{}',
         unread_counts=COALESCE((SELECT jsonb_object_agg(p.user_id::text,
           COALESCE((c.unread_counts ->> p.user_id::text)::integer,0)+1)
           FROM conversation_participants p WHERE p.conversation_id=c.id),'{}'::jsonb),
         updated_at=NOW() WHERE c.id=$1`, [conversationId, row.id, content, row.created_at],
    );
    return mapMessage(row);
  });
  return { message, conversation: await getConversationById(conversationId) };
};

export const emitNewMessage = (io, message, conversation) => {
  const rooms = [
    `conversation:${conversation._id}`,
    ...conversation.participants.map((participant) => `user:${participant._id}`),
  ];
  let recipients = io.to(rooms[0]);
  for (const room of rooms.slice(1)) recipients = recipients.to(room);

  recipients.emit("new-message", {
    message,
    conversation,
    unreadCounts: conversation.unreadCounts,
  });

  const sender = conversation.participants.find((participant) => participant._id === message.senderId);
  const senderName = message.senderType === "ai" ? "Fabae AI" : sender?.displayName ?? "Bạn bè";
  const title = conversation.type === "group" && conversation.group?.name
    ? `${senderName} trong ${conversation.group.name}`
    : `Tin nhắn mới từ ${senderName}`;
  const body = message.content?.trim() || (message.imgUrl ? "Đã gửi một hình ảnh" : "Bạn có tin nhắn mới");
  for (const participant of conversation.participants) {
    if (participant._id === message.senderId) continue;
    void sendPushToUser(participant._id, {
      title,
      body: body.slice(0, 120),
      tag: `message-${message._id}`,
      url: `/?conversation=${encodeURIComponent(conversation._id)}`,
    }, "messages").catch((error) => console.error("Không gửi được push cho tin nhắn", error));
  }
};
