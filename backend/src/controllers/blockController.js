import { query, withTransaction } from "../libs/db.js";
import { io } from "../socket/index.js";

const validId = (value) => /^\d{1,19}$/.test(String(value ?? ""))
  && BigInt(value) > 0n
  && BigInt(value) <= 9223372036854775807n;

export const getBlockedUsers = async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, b.created_at
       FROM blocked_users b JOIN users u ON u.id = b.blocked_id
       WHERE b.blocker_id = $1 ORDER BY b.created_at DESC`,
      [req.user._id],
    );
    return res.json({ users: result.rows.map((row) => ({
      _id: String(row.id), username: row.username, displayName: row.display_name,
      avatarUrl: row.avatar_url ?? null, blockedAt: row.created_at,
    })) });
  } catch (error) {
    console.error("Lỗi khi tải danh sách chặn", error);
    return res.status(500).json({ message: "Không thể tải danh sách đã chặn" });
  }
};

export const blockUser = async (req, res) => {
  const blockedId = String(req.params.userId ?? "");
  const blockerId = req.user._id;
  if (!validId(blockedId)) return res.status(400).json({ message: "Người dùng không hợp lệ" });
  if (blockedId === blockerId) return res.status(400).json({ message: "Không thể tự chặn mình" });
  try {
    const target = await query("SELECT 1 FROM users WHERE id = $1", [blockedId]);
    if (!target.rowCount) return res.status(404).json({ message: "Không tìm thấy người dùng" });
    await withTransaction(async (client) => {
      await client.query(
        "INSERT INTO blocked_users (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [blockerId, blockedId],
      );
    });
    io.to(`user:${blockerId}`).emit("block-state-changed");
    io.to(`user:${blockedId}`).emit("block-state-changed");
    return res.status(200).json({ message: "Đã chặn người dùng" });
  } catch (error) {
    console.error("Lỗi khi chặn người dùng", error);
    return res.status(500).json({ message: "Không thể chặn người dùng" });
  }
};

export const unblockUser = async (req, res) => {
  const blockedId = String(req.params.userId ?? "");
  if (!validId(blockedId)) return res.status(400).json({ message: "Người dùng không hợp lệ" });
  try {
    const result = await withTransaction(async (client) => {
      const removed = await client.query(
        "DELETE FROM blocked_users WHERE blocker_id = $1 AND blocked_id = $2 RETURNING blocked_id",
        [req.user._id, blockedId],
      );
      if (!removed.rowCount) return false;

      // Older versions deleted the friendship when blocking. Restore it on unblock
      // when their existing direct conversation confirms this was a friend chat.
      const conversation = await client.query(
        `SELECT 1 FROM conversations WHERE type = 'direct'
         AND direct_user_a = LEAST($1::bigint, $2::bigint)
         AND direct_user_b = GREATEST($1::bigint, $2::bigint)`,
        [req.user._id, blockedId],
      );
      if (conversation.rowCount) {
        await client.query(
          `INSERT INTO friends (user_a, user_b)
           VALUES (LEAST($1::bigint, $2::bigint), GREATEST($1::bigint, $2::bigint))
           ON CONFLICT DO NOTHING`,
          [req.user._id, blockedId],
        );
      }
      return true;
    });
    if (!result) return res.status(404).json({ message: "Người dùng này không nằm trong danh sách chặn" });
    io.to(`user:${req.user._id}`).emit("block-state-changed");
    io.to(`user:${blockedId}`).emit("block-state-changed");
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi bỏ chặn người dùng", error);
    return res.status(500).json({ message: "Không thể bỏ chặn người dùng" });
  }
};
