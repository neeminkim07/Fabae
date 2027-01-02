import bcrypt from "bcrypt";
import path from "node:path";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { avatarsDirectory, hasValidAvatarImageSignature, uploadImageFromBuffer } from "../middlewares/uploadMiddleware.js";
import { query, withTransaction } from "../libs/db.js";
import { getMessageImageExtension } from "../middlewares/messageImageUpload.js";
import { hasCloudinaryConfig, isImageFilename, removePrivateImage } from "../services/imageStorage.js";
import { io } from "../socket/index.js";
import { mapUser } from "../utils/dbMappers.js";

export const authMe = async (req, res) => res.status(200).json({ user: req.user });

export const getPrivacySettings = async (req, res) => {
  try {
    const result = await query(
      "SELECT story_visibility, allow_friend_requests, show_online_status FROM users WHERE id = $1",
      [req.user._id],
    );
    const settings = result.rows[0];
    if (!settings) return res.status(404).json({ message: "Không tìm thấy tài khoản" });
    return res.json({ privacy: {
      storyVisibility: settings.story_visibility,
      allowFriendRequests: settings.allow_friend_requests,
      showOnlineStatus: settings.show_online_status,
    } });
  } catch (error) {
    console.error("Lỗi khi tải cài đặt quyền riêng tư", error);
    return res.status(500).json({ message: "Không tải được cài đặt quyền riêng tư" });
  }
};

export const updatePrivacySettings = async (req, res) => {
  const { storyVisibility, allowFriendRequests, showOnlineStatus } = req.body ?? {};
  if (storyVisibility !== undefined && !["friends", "private"].includes(storyVisibility)) {
    return res.status(400).json({ message: "Đối tượng xem Story không hợp lệ" });
  }
  if (allowFriendRequests !== undefined && typeof allowFriendRequests !== "boolean") {
    return res.status(400).json({ message: "Cài đặt lời mời kết bạn không hợp lệ" });
  }
  if (showOnlineStatus !== undefined && typeof showOnlineStatus !== "boolean") {
    return res.status(400).json({ message: "Cài đặt trạng thái online không hợp lệ" });
  }
  if (storyVisibility === undefined && allowFriendRequests === undefined && showOnlineStatus === undefined) {
    return res.status(400).json({ message: "Không có cài đặt nào để cập nhật" });
  }
  try {
    const result = await query(
      `UPDATE users SET
         story_visibility = COALESCE($1, story_visibility),
         allow_friend_requests = COALESCE($2, allow_friend_requests),
         show_online_status = COALESCE($3, show_online_status),
         updated_at = NOW()
       WHERE id = $4
       RETURNING story_visibility, allow_friend_requests, show_online_status`,
      [storyVisibility ?? null, allowFriendRequests ?? null, showOnlineStatus ?? null, req.user._id],
    );
    if (!result.rows[0]) return res.status(404).json({ message: "Không tìm thấy tài khoản" });
    return res.json({ privacy: {
      storyVisibility: result.rows[0].story_visibility,
      allowFriendRequests: result.rows[0].allow_friend_requests,
      showOnlineStatus: result.rows[0].show_online_status,
    } });
  } catch (error) {
    console.error("Lỗi khi cập nhật cài đặt quyền riêng tư", error);
    return res.status(500).json({ message: "Không lưu được cài đặt quyền riêng tư" });
  }
};

const mapNotificationPreferences = (row) => ({
  messages: row.notify_messages,
  friendRequests: row.notify_friend_requests,
  friendActivity: row.notify_friend_activity,
  sound: row.notification_sound,
});

export const getNotificationPreferences = async (req, res) => {
  try {
    const result = await query(
      `SELECT notify_messages, notify_friend_requests, notify_friend_activity, notification_sound
       FROM users WHERE id = $1`, [req.user._id],
    );
    if (!result.rows[0]) return res.status(404).json({ message: "Không tìm thấy tài khoản" });
    return res.json({ preferences: mapNotificationPreferences(result.rows[0]) });
  } catch (error) {
    console.error("Lỗi khi tải cài đặt thông báo", error);
    return res.status(500).json({ message: "Không tải được cài đặt thông báo" });
  }
};

export const updateNotificationPreferences = async (req, res) => {
  const { messages, friendRequests, friendActivity, sound } = req.body ?? {};
  const values = [messages, friendRequests, friendActivity, sound];
  if (values.some((value) => value !== undefined && typeof value !== "boolean")) {
    return res.status(400).json({ message: "Cài đặt thông báo phải là bật hoặc tắt" });
  }
  if (values.every((value) => value === undefined)) {
    return res.status(400).json({ message: "Không có cài đặt thông báo nào để cập nhật" });
  }
  try {
    const result = await query(
      `UPDATE users SET notify_messages = COALESCE($1, notify_messages),
         notify_friend_requests = COALESCE($2, notify_friend_requests),
         notify_friend_activity = COALESCE($3, notify_friend_activity),
         notification_sound = COALESCE($4, notification_sound), updated_at = NOW()
       WHERE id = $5
       RETURNING notify_messages, notify_friend_requests, notify_friend_activity, notification_sound`,
      values.map((value) => value ?? null).concat(req.user._id),
    );
    if (!result.rows[0]) return res.status(404).json({ message: "Không tìm thấy tài khoản" });
    return res.json({ preferences: mapNotificationPreferences(result.rows[0]) });
  } catch (error) {
    console.error("Lỗi khi cập nhật cài đặt thông báo", error);
    return res.status(500).json({ message: "Không lưu được cài đặt thông báo" });
  }
};

export const deleteAccount = async (req, res) => {
  const { currentPassword, confirmation } = req.body ?? {};
  if (typeof currentPassword !== "string" || Buffer.byteLength(currentPassword, "utf8") > 72) {
    return res.status(400).json({ message: "Nhập mật khẩu hiện tại để xác nhận xóa tài khoản" });
  }
  if (confirmation !== "XOA TAI KHOAN") {
    return res.status(400).json({ message: "Cụm xác nhận chưa chính xác" });
  }

  try {
    const deleted = await withTransaction(async (client) => {
      const selected = await client.query(
        "SELECT hashed_password, avatar_id, avatar_url FROM users WHERE id = $1 FOR UPDATE",
        [req.user._id],
      );
      const account = selected.rows[0];
      if (!account || !(await bcrypt.compare(currentPassword, account.hashed_password))) return { invalid: true };

      const [stories, library, messages] = await Promise.all([
        client.query("SELECT image_filename FROM stories WHERE user_id = $1", [req.user._id]),
        client.query("SELECT image_filename FROM library_items WHERE user_id = $1", [req.user._id]),
        client.query(
          `SELECT m.img_url FROM messages m JOIN conversations c ON c.id = m.conversation_id
           WHERE m.img_url ~* '^/(api/messages/images|uploads)/[0-9a-f-]{36}\\.(jpg|png|webp|gif)$'
             AND (m.sender_id = $1 OR (c.type = 'direct' AND (c.direct_user_a = $1 OR c.direct_user_b = $1)))`,
          [req.user._id],
        ),
      ]);
      const mediaFilenames = new Set([
        ...stories.rows.map((row) => row.image_filename),
        ...library.rows.map((row) => row.image_filename),
        ...messages.rows.map((row) => path.basename(row.img_url)),
      ].filter(isImageFilename));

      await client.query("DELETE FROM notifications WHERE actor_id = $1", [req.user._id]);
      await client.query(
        `WITH affected AS (
           SELECT id FROM conversations WHERE type = 'group' AND last_message_sender_id = $1
         ), latest AS (
           SELECT DISTINCT ON (m.conversation_id) m.conversation_id, m.id, m.content, m.sender_id, m.created_at
           FROM messages m JOIN affected a ON a.id = m.conversation_id
           WHERE m.sender_id IS DISTINCT FROM $1 ORDER BY m.conversation_id, m.created_at DESC, m.id DESC
         )
         UPDATE conversations c SET last_message_id = latest.id, last_message_content = latest.content,
           last_message_sender_id = latest.sender_id, last_message_at = latest.created_at,
           seen_by = array_remove(c.seen_by, $1::bigint), unread_counts = c.unread_counts - $1::text,
           updated_at = NOW()
         FROM affected a LEFT JOIN latest ON latest.conversation_id = a.id
         WHERE c.id = a.id`,
        [req.user._id],
      );
      await client.query(
        `UPDATE conversations SET seen_by = array_remove(seen_by, $1::bigint),
           unread_counts = unread_counts - $1::text
         WHERE type = 'group' AND id IN (
           SELECT conversation_id FROM conversation_participants WHERE user_id = $1
         )`,
        [req.user._id],
      );

      await client.query("DELETE FROM users WHERE id = $1", [req.user._id]);
      return { invalid: false, avatarId: account.avatar_id, avatarUrl: account.avatar_url, mediaFilenames: [...mediaFilenames] };
    });
    if (deleted.invalid) return res.status(401).json({ message: "Mật khẩu hiện tại không chính xác" });

    io.in(`user:${req.user._id}`).disconnectSockets(true);
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    });
    for (const filename of deleted.mediaFilenames) {
      try {
        const remaining = await query("SELECT 1 FROM messages WHERE img_url = ANY($1::text[]) LIMIT 1", [
          [`/api/messages/images/${filename}`, `/uploads/${filename}`],
        ]);
        if (!remaining.rowCount) await removePrivateImage(filename);
      } catch (error) {
        console.error("Không dọn được ảnh của tài khoản đã xóa", filename, error);
      }
    }
    if (deleted.avatarId) {
      await cloudinary.uploader.destroy(deleted.avatarId).catch((error) => {
        console.error("Không xóa được avatar Cloudinary của tài khoản đã xóa", error);
      });
    } else if (deleted.avatarUrl) {
      const localAvatar = deleted.avatarUrl.match(/\/avatars\/([\da-f-]{36}\.(?:jpg|png|webp|gif))$/i);
      if (localAvatar) {
        await unlink(path.join(avatarsDirectory, localAvatar[1])).catch((error) => {
          if (error.code !== "ENOENT") console.error("Không xóa được avatar cục bộ của tài khoản đã xóa", error);
        });
      }
    }
    return res.status(200).json({ message: "Tài khoản và dữ liệu riêng của bạn đã được xóa." });
  } catch (error) {
    console.error("Lỗi khi xóa tài khoản", error);
    return res.status(500).json({ message: "Không thể xóa tài khoản lúc này" });
  }
};

export const updateMe = async (req, res) => {
  const displayName = typeof req.body?.displayName === "string" ? req.body.displayName.trim() : "";
  const username = typeof req.body?.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const bio = typeof req.body?.bio === "string" ? req.body.bio.trim() : "";

  if (!displayName || displayName.length > 80) {
    return res.status(400).json({ message: "Tên hiển thị phải có từ 1 đến 80 ký tự" });
  }
  if (!/^[a-z0-9_.]{3,40}$/.test(username)) {
    return res.status(400).json({ message: "Username chỉ gồm chữ thường, số, dấu chấm hoặc gạch dưới (3–40 ký tự)" });
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Email không hợp lệ" });
  }
  if (phone.length > 32) return res.status(400).json({ message: "Số điện thoại tối đa 32 ký tự" });
  if (bio.length > 500) return res.status(400).json({ message: "Giới thiệu tối đa 500 ký tự" });

  try {
    const result = await query(
      `UPDATE users SET username = $1, email = $2, display_name = $3,
         phone = $4, bio = $5, updated_at = NOW()
       WHERE id = $6 RETURNING *`,
      [username, email, displayName, phone || null, bio || null, req.user._id],
    );
    if (!result.rows[0]) return res.status(404).json({ message: "Người dùng không tồn tại" });
    return res.status(200).json({ user: mapUser(result.rows[0]) });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ message: "Username hoặc email đã được sử dụng" });
    console.error("Lỗi khi cập nhật hồ sơ", error);
    return res.status(500).json({ message: "Không thể cập nhật hồ sơ" });
  }
};

export const searchUserByUsername = async (req, res) => {
  try {
    const username = typeof req.query.username === "string" ? req.query.username.trim().toLowerCase() : "";
    if (!/^[a-z0-9_.]{3,40}$/.test(username)) return res.status(400).json({ message: "Username không hợp lệ" });

    const result = await query(
      "SELECT * FROM users WHERE username = $1",
      [username],
    );
    const user = mapUser(result.rows[0]);
    return res.status(200).json({ user: user ? {
      _id: user._id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    } : null });
  } catch (error) {
    console.error("Lỗi xảy ra khi searchUserByUsername", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const uploadAvatar = async (req, res) => {
  let newPublicId = null;
  let localFilename = null;
  try {
    if (!req.file) return res.status(400).json({ message: "Chọn ảnh JPEG, PNG, WebP hoặc GIF" });
    if (!hasValidAvatarImageSignature(req.file.mimetype, req.file.buffer)) {
      return res.status(400).json({ message: "Ảnh đại diện phải là JPEG, PNG, WebP hoặc GIF hợp lệ" });
    }

    const current = await query("SELECT avatar_id, avatar_url FROM users WHERE id = $1", [req.user._id]);
    if (!current.rows[0]) return res.status(404).json({ message: "Người dùng không tồn tại" });

    let avatarUrl;
    let avatarId = null;
    if (hasCloudinaryConfig()) {
      const uploaded = await uploadImageFromBuffer(req.file.buffer);
      avatarUrl = uploaded.secure_url;
      avatarId = uploaded.public_id;
      newPublicId = uploaded.public_id;
    } else if (process.env.NODE_ENV === "production") {
      return res.status(503).json({ message: "Dịch vụ lưu ảnh đại diện chưa được cấu hình." });
    }

    if (!avatarUrl) {
      const extension = getMessageImageExtension(req.file.mimetype);
      if (!extension) return res.status(400).json({ message: "Định dạng ảnh đại diện không hợp lệ" });
      localFilename = `${randomUUID()}${extension}`;
      await mkdir(avatarsDirectory, { recursive: true });
      await writeFile(path.join(avatarsDirectory, localFilename), req.file.buffer, { flag: "wx" });
      const protocol = process.env.NODE_ENV === "production" ? "https" : req.protocol;
      avatarUrl = `${protocol}://${req.get("host")}/avatars/${localFilename}`;
    }

    const updated = await query(
      `UPDATE users SET avatar_url = $1, avatar_id = $2, updated_at = NOW()
       WHERE id = $3 RETURNING avatar_url`,
      [avatarUrl, avatarId, req.user._id],
    );
    if (!updated.rows[0]?.avatar_url) {
      if (localFilename) await unlink(path.join(avatarsDirectory, localFilename)).catch(() => undefined);
      if (newPublicId) await cloudinary.uploader.destroy(newPublicId).catch(() => undefined);
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }
    newPublicId = null;

    const previous = current.rows[0];
    if (previous.avatar_id && previous.avatar_id !== avatarId) {
      void cloudinary.uploader.destroy(previous.avatar_id).catch((error) => console.warn("Không xóa được avatar Cloudinary cũ", error.message));
    } else if (previous.avatar_url) {
      const match = previous.avatar_url.match(/\/avatars\/([\da-f-]{36}\.(?:jpg|png|webp|gif))$/i);
      if (match && match[1] !== localFilename) {
        await unlink(path.join(avatarsDirectory, match[1])).catch((error) => {
          if (error.code !== "ENOENT") console.warn("Không xóa được avatar cục bộ cũ", error.message);
        });
      }
    }
    localFilename = null;

    const visibleTo = await query(
      `SELECT DISTINCT user_id FROM (
         SELECT CASE WHEN user_a = $1 THEN user_b ELSE user_a END AS user_id
         FROM friends WHERE user_a = $1 OR user_b = $1
         UNION
         SELECT other.user_id
         FROM conversation_participants mine
         JOIN conversations c ON c.id = mine.conversation_id AND c.type = 'group'
         JOIN conversation_participants other ON other.conversation_id = mine.conversation_id
         WHERE mine.user_id = $1 AND other.user_id <> $1
       ) visible_users`,
      [req.user._id],
    );
    const rooms = [`user:${req.user._id}`, ...visibleTo.rows.map(({ user_id }) => `user:${user_id}`)];
    io.to(rooms).emit("profile-avatar-updated", {
      userId: String(req.user._id),
      avatarUrl: updated.rows[0].avatar_url,
    });

    return res.status(200).json({ avatarUrl: updated.rows[0].avatar_url });
  } catch (error) {
    console.error("Lỗi xảy ra khi upload avatar", error);
    if (localFilename) await unlink(path.join(avatarsDirectory, localFilename)).catch(() => undefined);
    if (newPublicId) await cloudinary.uploader.destroy(newPublicId).catch(() => undefined);
    return res.status(500).json({ message: "Không lưu được ảnh đại diện. Hãy thử lại." });
  }
};
