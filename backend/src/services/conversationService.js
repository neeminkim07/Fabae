import { query, withTransaction } from "../libs/db.js";

export const getConversationById = async (id) => {
  const result = await query("SELECT * FROM conversations WHERE id = $1", [id]);
  const row = result.rows[0];
  if (!row) return null;

  const [participantsResult, seenResult, lastMessageResult] = await Promise.all([
    query(
      `SELECT u.id, u.display_name, u.avatar_url, p.joined_at
       FROM conversation_participants p JOIN users u ON u.id = p.user_id
       WHERE p.conversation_id = $1 ORDER BY p.joined_at, p.user_id`,
      [id],
    ),
    query(
      `SELECT u.id, u.display_name, u.avatar_url FROM users u
       WHERE u.id = ANY($1::bigint[])`,
      [row.seen_by],
    ),
    row.last_message_id ? query(
      `SELECT m.*, u.display_name AS sender_display_name, u.avatar_url AS sender_avatar_url
       FROM messages m LEFT JOIN users u ON u.id = m.sender_id WHERE m.id = $1`,
      [row.last_message_id],
    ) : Promise.resolve({ rows: [] }),
  ]);

  const lastRow = lastMessageResult.rows[0];
  const lastImageExpired = Boolean(lastRow?.image_expires_at
    && (!lastRow.img_url || new Date(lastRow.image_expires_at).getTime() <= Date.now()));
  const lastMessage = lastRow ? {
    _id: String(lastRow.id),
    content: lastRow.is_deleted
      ? "Tin nhắn đã bị xóa"
      : lastRow.is_hidden
      ? "Tin nhắn đã bị quản trị viên ẩn"
      : lastRow.content ?? (lastImageExpired ? "Ảnh đã hết hạn" : lastRow.img_url ? "📷 Hình ảnh" : null),
    createdAt: lastRow.created_at,
    sender: {
      _id: lastRow.sender_id == null ? null : String(lastRow.sender_id),
      displayName: lastRow.sender_type === "ai" ? "Fabae AI" : lastRow.sender_display_name,
      avatarUrl: lastRow.sender_avatar_url ?? null,
    },
  } : null;

  return {
    _id: String(row.id),
    type: row.type,
    group: row.type === "group" ? { name: row.group_name, createdBy: String(row.created_by) } : null,
    participants: participantsResult.rows.map((participant) => ({
      _id: String(participant.id),
      displayName: participant.display_name,
      avatarUrl: participant.avatar_url ?? null,
      joinedAt: participant.joined_at,
    })),
    lastMessageAt: row.last_message_at,
    lastMessage,
    seenBy: seenResult.rows.map((user) => ({
      _id: String(user.id), displayName: user.display_name, avatarUrl: user.avatar_url ?? null,
    })),
    unreadCounts: row.unread_counts ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const findDirectConversationId = async (userA, userB) => {
  const result = await query(
    `SELECT id FROM conversations
     WHERE type = 'direct' AND direct_user_a = LEAST($1::bigint, $2::bigint)
       AND direct_user_b = GREATEST($1::bigint, $2::bigint)`,
    [userA, userB],
  );
  return result.rows[0] ? String(result.rows[0].id) : null;
};

export const createDirectConversation = async (userA, userB) => withTransaction(async (client) => {
  const created = await client.query(
    `INSERT INTO conversations (type, direct_user_a, direct_user_b, last_message_at)
     VALUES ('direct', LEAST($1::bigint, $2::bigint), GREATEST($1::bigint, $2::bigint), NOW())
     ON CONFLICT (direct_user_a, direct_user_b) WHERE type = 'direct'
     DO UPDATE SET updated_at = NOW() RETURNING id`,
    [userA, userB],
  );
  const id = created.rows[0].id;
  await client.query(
    `INSERT INTO conversation_participants (conversation_id, user_id)
     VALUES ($1, $2), ($1, $3) ON CONFLICT DO NOTHING`,
    [id, userA, userB],
  );
  return String(id);
});

export const createGroupConversation = async (creatorId, name, memberIds) => withTransaction(async (client) => {
  const created = await client.query(
    `INSERT INTO conversations (type, group_name, created_by, last_message_at)
     VALUES ('group', $1, $2, NOW()) RETURNING id`,
    [name, creatorId],
  );
  const id = created.rows[0].id;
  const participants = [...new Set([String(creatorId), ...memberIds.map(String)])];
  for (const userId of participants) {
    await client.query(
      "INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2)",
      [id, userId],
    );
  }
  return String(id);
});

export const getConversationIdsForUser = async (userId) => {
  const result = await query(
    "SELECT conversation_id FROM conversation_participants WHERE user_id = $1",
    [userId],
  );
  return result.rows.map((row) => String(row.conversation_id));
};
