export const mapUser = (row) => row ? ({
  _id: String(row.id),
  username: row.username,
  email: row.email,
  displayName: row.display_name,
  avatarUrl: row.avatar_url ?? null,
  bio: row.bio ?? null,
  phone: row.phone ?? null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
}) : null;

export const mapMessage = (row) => row ? ({
  _id: String(row.id),
  conversationId: String(row.conversation_id),
  senderId: String(row.sender_id),
  content: row.content,
  imgUrl: row.img_url ?? null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
}) : null;

export const mapFriendRequest = (row, from = undefined, to = undefined) => row ? ({
  _id: String(row.id),
  from: from ?? String(row.from_user_id),
  to: to ?? String(row.to_user_id),
  message: row.message ?? "",
  createdAt: row.created_at,
  updatedAt: row.updated_at,
}) : null;
