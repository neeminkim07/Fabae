import { query, withTransaction } from "../libs/db.js";
import { mapFriendRequest } from "../utils/dbMappers.js";
import { io } from "../socket/index.js";
import { sendPushToUser } from "../services/pushService.js";
import { getConversationById } from "../services/conversationService.js";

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
    if (req.body?.message !== undefined && typeof req.body.message !== "string") {
      return res.status(400).json({ message: "Lời nhắn phải là văn bản" });
    }
    const message = req.body?.message?.trim() ?? "";
    if (!/^\d{1,19}$/.test(to) || BigInt(to) <= 0n || BigInt(to) > 9223372036854775807n) return res.status(400).json({ message: "Người nhận không hợp lệ" });
    if (from === to) return res.status(400).json({ message: "Không thể gửi lời mời kết bạn cho chính mình" });
    if (message.length > 300) return res.status(400).json({ message: "Lời nhắn tối đa 300 ký tự" });

    const [userExists, friendship, existingRequest, senderResult] = await Promise.all([
      query("SELECT allow_friend_requests FROM users WHERE id = $1", [to]),
      query(`SELECT 1 FROM friends WHERE user_a = LEAST($1::bigint, $2::bigint)
             AND user_b = GREATEST($1::bigint, $2::bigint)`, [from, to]),
      query(`SELECT 1 FROM friend_requests WHERE (from_user_id = $1 AND to_user_id = $2)
             OR (from_user_id = $2 AND to_user_id = $1)`, [from, to]),
      query("SELECT id, username, display_name, avatar_url FROM users WHERE id = $1", [from]),
    ]);
    if (!userExists.rowCount) return res.status(404).json({ message: "Người dùng không tồn tại" });
    if (!userExists.rows[0].allow_friend_requests) return res.status(403).json({ message: "Người dùng hiện không nhận lời mời kết bạn" });
    const blocked = await query(
      `SELECT 1 FROM blocked_users WHERE (blocker_id = $1 AND blocked_id = $2)
       OR (blocker_id = $2 AND blocked_id = $1)`, [from, to],
    );
    if (blocked.rowCount) return res.status(403).json({ message: "Không thể gửi lời mời kết bạn cho người dùng này" });
    if (friendship.rowCount) return res.status(400).json({ message: "Hai người đã là bạn bè" });
    if (existingRequest.rowCount) return res.status(400).json({ message: "Đã có lời mời kết bạn đang chờ" });

    const result = await query(
      `INSERT INTO friend_requests (from_user_id, to_user_id, message)
       VALUES ($1, $2, $3) RETURNING *`,
      [from, to, message],
    );
    const sender = senderResult.rows[0];
    io.to(`user:${to}`).emit("new-friend-request", {
      request: mapFriendRequest(result.rows[0]),
      from: sender ? {
        _id: String(sender.id),
        username: sender.username,
        displayName: sender.display_name,
        avatarUrl: sender.avatar_url ?? null,
      } : null,
    });
    void sendPushToUser(to, {
      title: "Lời mời kết bạn mới",
      body: `${sender?.display_name ?? "Ai đó"} đã gửi lời mời kết bạn cho bạn`,
      tag: `friend-request-${result.rows[0].id}`,
      url: "/",
    }, "friendRequests").catch((error) => console.error("Không gửi được push lời mời kết bạn", error));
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
    if (!/^\d{1,19}$/.test(requestId) || BigInt(requestId) <= 0n || BigInt(requestId) > 9223372036854775807n) return res.status(400).json({ message: "ID lời mời không hợp lệ" });

    const newFriend = await withTransaction(async (client) => {
      const found = await client.query("SELECT * FROM friend_requests WHERE id = $1 FOR UPDATE", [requestId]);
      const request = found.rows[0];
      if (!request) return { status: 404 };
      if (String(request.to_user_id) !== req.user._id) return { status: 403 };

      // Serialize acceptances for both accounts so concurrent requests cannot exceed the limit.
      await client.query("SELECT id FROM users WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE",
        [[request.from_user_id, request.to_user_id]]);
      const counts = await client.query(
        `SELECT id, (SELECT COUNT(*) FROM friends f WHERE f.user_a = u.id OR f.user_b = u.id)::int AS count
         FROM users u WHERE id = ANY($1::bigint[])`,
        [[request.from_user_id, request.to_user_id]],
      );
      if (counts.rows.some((row) => row.count >= 20)) return { status: 422 };

      const blocked = await client.query(
        `SELECT 1 FROM blocked_users WHERE (blocker_id = $1 AND blocked_id = $2)
         OR (blocker_id = $2 AND blocked_id = $1)`, [request.from_user_id, request.to_user_id],
      );
      if (blocked.rowCount) {
        await client.query("DELETE FROM friend_requests WHERE id = $1", [requestId]);
        return { status: 409 };
      }

      await client.query(
        `INSERT INTO friends (user_a, user_b)
         VALUES (LEAST($1::bigint, $2::bigint), GREATEST($1::bigint, $2::bigint))
         ON CONFLICT DO NOTHING`,
        [request.from_user_id, request.to_user_id],
      );
      const conversationResult = await client.query(
        `INSERT INTO conversations (type, direct_user_a, direct_user_b, last_message_at)
         VALUES ('direct', LEAST($1::bigint, $2::bigint), GREATEST($1::bigint, $2::bigint), NOW())
         ON CONFLICT (direct_user_a, direct_user_b) WHERE type = 'direct'
         DO UPDATE SET updated_at = NOW() RETURNING id`,
        [request.from_user_id, request.to_user_id],
      );
      await client.query(
        `INSERT INTO conversation_participants (conversation_id, user_id)
         VALUES ($1, $2), ($1, $3) ON CONFLICT DO NOTHING`,
        [conversationResult.rows[0].id, request.from_user_id, request.to_user_id],
      );
      await client.query("DELETE FROM friend_requests WHERE id = $1", [requestId]);
      const profile = await client.query(
        "SELECT id, username, display_name, avatar_url FROM users WHERE id = $1",
        [request.from_user_id],
      );
      const accepter = await client.query(
        "SELECT id, username, display_name, avatar_url FROM users WHERE id = $1",
        [request.to_user_id],
      );
      const accepterUser = accepter.rows[0];
      const notificationMessage = `${accepterUser?.display_name ?? "Một người dùng"} đã chấp nhận lời mời kết bạn của bạn`;
      const notificationResult = await client.query(
        `INSERT INTO notifications (user_id, actor_id, type, message)
         VALUES ($1, $2, 'friend_request_accepted', $3)
         RETURNING id, type, message, read_at, created_at`,
        [request.from_user_id, request.to_user_id, notificationMessage],
      );
      return {
        profile: profile.rows[0],
        accepter: accepterUser,
        conversationId: String(conversationResult.rows[0].id),
        requesterId: String(request.from_user_id),
        notification: notificationResult.rows[0],
      };
    });

    if (newFriend.status === 404) return res.status(404).json({ message: "Không tìm thấy lời mời kết bạn" });
    if (newFriend.status === 403) return res.status(403).json({ message: "Bạn không có quyền chấp nhận lời mời này" });
    if (newFriend.status === 409) return res.status(409).json({ message: "Không thể chấp nhận lời mời từ người dùng đã bị chặn" });
    if (newFriend.status === 422) return res.status(422).json({ message: "Một trong hai tài khoản đã đạt giới hạn 20 bạn bè" });
    const profile = newFriend.profile;
    const conversation = await getConversationById(newFriend.conversationId);
    for (const participant of conversation.participants) {
      io.to(`user:${participant._id}`).emit("new-conversation", conversation);
    }
    io.to(`user:${newFriend.requesterId}`).emit("friend-request-accepted", {
      notification: {
        _id: String(newFriend.notification.id),
        type: newFriend.notification.type,
        message: newFriend.notification.message,
        readAt: newFriend.notification.read_at,
        createdAt: newFriend.notification.created_at,
        actor: newFriend.accepter ? {
          _id: String(newFriend.accepter.id),
          username: newFriend.accepter.username,
          displayName: newFriend.accepter.display_name,
          avatarUrl: newFriend.accepter.avatar_url ?? null,
        } : null,
      },
    });
    void sendPushToUser(newFriend.requesterId, {
      title: "Lời mời kết bạn được chấp nhận",
      body: newFriend.notification.message,
      tag: `friend-accepted-${newFriend.notification.id}`,
      url: "/",
    }, "friendActivity").catch((error) => console.error("Không gửi được push chấp nhận kết bạn", error));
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
    if (!/^\d{1,19}$/.test(requestId) || BigInt(requestId) <= 0n || BigInt(requestId) > 9223372036854775807n) return res.status(400).json({ message: "ID lời mời không hợp lệ" });
    const declined = await withTransaction(async (client) => {
      const deleted = await client.query(
        `DELETE FROM friend_requests
         WHERE id = $1 AND to_user_id = $2
         RETURNING from_user_id, to_user_id`,
        [requestId, req.user._id],
      );
      const request = deleted.rows[0];
      if (!request) return null;

      const [requesterResult, declinerResult] = await Promise.all([
        client.query("SELECT id, username, display_name, avatar_url FROM users WHERE id = $1", [request.from_user_id]),
        client.query("SELECT id, username, display_name, avatar_url FROM users WHERE id = $1", [request.to_user_id]),
      ]);
      const requester = requesterResult.rows[0];
      const decliner = declinerResult.rows[0];
      const message = `${decliner?.display_name ?? "Một người dùng"} đã từ chối lời mời kết bạn của bạn`;
      const notificationResult = await client.query(
        `INSERT INTO notifications (user_id, actor_id, type, message)
         VALUES ($1, $2, 'friend_request_declined', $3)
         RETURNING id, type, message, read_at, created_at`,
        [request.from_user_id, request.to_user_id, message],
      );

      return { requester, decliner, notification: notificationResult.rows[0] };
    });
    if (!declined) return res.status(404).json({ message: "Không tìm thấy lời mời hoặc bạn không có quyền từ chối" });

    if (declined.requester) {
      io.to(`user:${declined.requester.id}`).emit("friend-request-declined", {
        notification: {
          _id: String(declined.notification.id),
          type: declined.notification.type,
          message: declined.notification.message,
          readAt: declined.notification.read_at,
          createdAt: declined.notification.created_at,
          actor: declined.decliner ? {
            _id: String(declined.decliner.id),
            username: declined.decliner.username,
            displayName: declined.decliner.display_name,
            avatarUrl: declined.decliner.avatar_url ?? null,
          } : null,
        },
      });
      void sendPushToUser(String(declined.requester.id), {
        title: "Lời mời kết bạn bị từ chối",
        body: declined.notification.message,
        tag: `friend-declined-${declined.notification.id}`,
        url: "/",
      }, "friendActivity").catch((error) => console.error("Không gửi được push từ chối kết bạn", error));
    }
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi từ chối lời mời kết bạn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getAllFriends = async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.username, u.display_name, u.avatar_url,
         EXISTS (SELECT 1 FROM blocked_users b
           WHERE (b.blocker_id = $1 AND b.blocked_id = u.id)
              OR (b.blocker_id = u.id AND b.blocked_id = $1)) AS is_blocked
       FROM friends f JOIN users u ON u.id = CASE WHEN f.user_a = $1 THEN f.user_b ELSE f.user_a END
       WHERE f.user_a = $1 OR f.user_b = $1 ORDER BY u.display_name`,
      [req.user._id],
    );
    return res.status(200).json({ friends: result.rows.map((row) => ({
      _id: String(row.id), username: row.username,
      displayName: row.display_name, avatarUrl: row.avatar_url, isBlocked: row.is_blocked,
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
