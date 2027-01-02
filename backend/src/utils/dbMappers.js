export const mapUser = (row) => row ? ({
  _id: String(row.id),
  username: row.username,
  email: row.email,
  displayName: row.display_name,
  avatarUrl: row.avatar_url ?? null,
  bio: row.bio ?? null,
  phone: row.phone ?? null,
  role: row.role ?? "user",
  createdAt: row.created_at,
  updatedAt: row.updated_at,
}) : null;

export const mapMessage = (row) => {
  if (!row) return null;
  const imageExpiresAt = row.image_expires_at ? new Date(row.image_expires_at) : null;
  const imageExpired = !row.is_hidden && Boolean(imageExpiresAt
    && (!row.img_url || imageExpiresAt.getTime() <= Date.now()));
  return {
    _id: String(row.id),
    conversationId: String(row.conversation_id),
    senderId: row.sender_id == null ? null : String(row.sender_id),
    senderType: row.sender_type ?? "user",
    senderDisplayName: row.sender_type === "ai" ? "Fabae AI" : row.sender_display_name ?? null,
    content: row.is_deleted ? "Tin nhắn đã bị xóa" : row.is_hidden ? "Tin nhắn đã bị quản trị viên ẩn" : row.content,
    imgUrl: row.is_deleted || row.is_hidden || imageExpired ? null : row.img_url ?? null,
    isDeleted: Boolean(row.is_deleted),
    isStoryReply: !row.is_deleted && !row.is_hidden && Boolean(row.is_story_reply),
    replyStoryId: row.is_deleted || row.is_hidden || !row.reply_story_id ? null : String(row.reply_story_id),
    replyToMessageId: row.is_deleted || row.is_hidden || !row.reply_to_message_id ? null : String(row.reply_to_message_id),
    replyPreview: row.is_deleted || row.is_hidden ? null : row.reply_preview ?? null,
    isForwarded: !row.is_deleted && !row.is_hidden && Boolean(row.is_forwarded),
    imageExpiresAt: row.image_expires_at ?? null,
    imageExpired,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const mapFriendRequest = (row, from = undefined, to = undefined) => row ? ({
  _id: String(row.id),
  from: from ?? String(row.from_user_id),
  to: to ?? String(row.to_user_id),
  message: row.message ?? "",
  createdAt: row.created_at,
  updatedAt: row.updated_at,
}) : null;
