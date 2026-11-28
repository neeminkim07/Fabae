import { query, withTransaction } from "../libs/db.js";
import { mapFriendRequest } from "../utils/dbMappers.js";

const friendProfile = (row, prefix) => ({
  _id: String(row[`${prefix}_id`]),
  username: row[`${prefix}_username`],
  displayName: row[`${prefix}_display_name`],
  avatarUrl: row[`${prefix}_avatar_url`] ?? null,
});

export const sendFriendRequest = async (req, res) => {
  try {
    const from = req.user._id;
    const to = String(req.body?.to ?? "");
    const message = req.body?.message?.trim() ?? "";
    if (!/^\d+$/.test(to) || BigInt(to) <= 0n) return res.status(400).json({ message: "Người nhận không hợp lệ" });
    if (from === to) return res.status(400).json({ message: "Không thể gửi lời mời kết bạn cho chính mình" });
    if (message.length > 300) return res.status(400).json({ message: "Lời nhắn tối đa 300 ký tự" });

    const [userExists, friendship, existingRequest] = await Promise.all([
      query("SELECT 1 FROM users WHERE id = $1", [to]),
      query(`SELECT 1 FROM friends WHERE user_a = LEAST($1::bigint, $2::bigint)
             AND user_b = GREATEST($1::bigint, $2::bigint)`, [from, to]),
      query(`SELECT 1 FROM friend_requests WHERE (from_user_id = $1 AND to_user_id = $2)
             OR (from_user_id = $2 AND to_user_id = $1)`, [from, to]),
    ]);
    if (!userExists.rowCount) return res.status(404).json({ message: "Người dùng không tồn tại" });
    if (friendship.rowCount) return res.status(400).json({ message: "Hai người đã là bạn bè" });
    if (existingRequest.rowCount) return res.status(400).json({ message: "Đã có lời mời kết bạn đang chờ" });

    const result = await query(
      `INSERT INTO friend_requests (from_user_id, to_user_id, message)
       VALUES ($1, $2, $3) RETURNING *`,
      [from, to, message],
    );
    return res.status(201).json({
      message: "Gửi lời mời kết bạn thành công",
      request: mapFriendRequest(result.rows[0]),
    });
  } catch (error) {
    console.error("Lỗi khi gửi yêu cầu kết bạn", error);
    if (error.code === "23505") return res.status(409).json({ message: "Đã có lời mời đang chờ" });
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const acceptFriendRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    if (!/^\d+$/.test(requestId)) return res.status(400).json({ message: "ID lời mời không hợp lệ" });

    const newFriend = await withTransaction(async (client) => {
      const found = await client.query("SELECT * FROM friend_requests WHERE id = $1 FOR UPDATE", [requestId]);
      const request = found.rows[0];
      if (!request) return { status: 404 };
      if (String(request.to_user_id) !== req.user._id) return { status: 403 };

      await client.query(
        `INSERT INTO friends (user_a, user_b)
         VALUES (LEAST($1::bigint, $2::bigint), GREATEST($1::bigint, $2::bigint))
         ON CONFLICT DO NOTHING`,
        [request.from_user_id, request.to_user_id],
      );
      await client.query("DELETE FROM friend_requests WHERE id = $1", [requestId]);
      const profile = await client.query(
        "SELECT id, username, display_name, avatar_url FROM users WHERE id = $1",
        [request.from_user_id],
      );
      return { profile: profile.rows[0] };
    });

    if (newFriend.status === 404) return res.status(404).json({ message: "Không tìm thấy lời mời kết bạn" });
    if (newFriend.status === 403) return res.status(403).json({ message: "Bạn không có quyền chấp nhận lời mời này" });
    const profile = newFriend.profile;
    return res.status(200).json({
      message: "Chấp nhận lời mời kết bạn thành công",
      newFriend: profile ? {
        _id: String(profile.id),
        displayName: profile.display_name,
        avatarUrl: profile.avatar_url,
      } : null,
    });
  } catch (error) {
    console.error("Lỗi khi chấp nhận lời mời kết bạn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const declineFriendRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    if (!/^\d+$/.test(requestId)) return res.status(400).json({ message: "ID lời mời không hợp lệ" });
    const deleted = await query(
      "DELETE FROM friend_requests WHERE id = $1 AND to_user_id = $2 RETURNING id",
      [requestId, req.user._id],
    );
    if (!deleted.rowCount) return res.status(404).json({ message: "Không tìm thấy lời mời hoặc bạn không có quyền từ chối" });
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi từ chối lời mời kết bạn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getAllFriends = async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.username, u.display_name, u.avatar_url
       FROM friends f JOIN users u ON u.id = CASE WHEN f.user_a = $1 THEN f.user_b ELSE f.user_a END
       WHERE f.user_a = $1 OR f.user_b = $1 ORDER BY u.display_name`,
      [req.user._id],
    );
    return res.status(200).json({ friends: result.rows.map((row) => ({
      _id: String(row.id), username: row.username,
      displayName: row.display_name, avatarUrl: row.avatar_url,
    })) });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách bạn bè", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getFriendRequests = async (req, res) => {
  try {
    const [sentResult, receivedResult] = await Promise.all([
      query(`SELECT r.*, u.id AS to_id, u.username AS to_username,
             u.display_name AS to_display_name, u.avatar_url AS to_avatar_url
             FROM friend_requests r JOIN users u ON u.id = r.to_user_id
             WHERE r.from_user_id = $1 ORDER BY r.created_at DESC`, [req.user._id]),
      query(`SELECT r.*, u.id AS from_id, u.username AS from_username,
             u.display_name AS from_display_name, u.avatar_url AS from_avatar_url
             FROM friend_requests r JOIN users u ON u.id = r.from_user_id
             WHERE r.to_user_id = $1 ORDER BY r.created_at DESC`, [req.user._id]),
    ]);
    const sent = sentResult.rows.map((row) => mapFriendRequest(row, undefined, friendProfile(row, "to")));
    const received = receivedResult.rows.map((row) => mapFriendRequest(row, friendProfile(row, "from"), undefined));
    return res.status(200).json({ sent, received });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách yêu cầu kết bạn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
