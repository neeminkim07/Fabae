import { uploadImageFromBuffer } from "../middlewares/uploadMiddleware.js";
import { query } from "../libs/db.js";
import { mapUser } from "../utils/dbMappers.js";

export const authMe = async (req, res) => res.status(200).json({ user: req.user });

export const searchUserByUsername = async (req, res) => {
  try {
    const username = req.query.username?.trim().toLowerCase();
    if (!username) return res.status(400).json({ message: "Cần cung cấp username trong query." });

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
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const result = await uploadImageFromBuffer(req.file.buffer);
    const updated = await query(
      `UPDATE users SET avatar_url = $1, avatar_id = $2, updated_at = NOW()
       WHERE id = $3 RETURNING avatar_url`,
      [result.secure_url, result.public_id, req.user._id],
    );
    if (!updated.rows[0]?.avatar_url) return res.status(404).json({ message: "Người dùng không tồn tại" });

    return res.status(200).json({ avatarUrl: updated.rows[0].avatar_url });
  } catch (error) {
    console.error("Lỗi xảy ra khi upload avatar", error);
    return res.status(500).json({ message: "Upload failed" });
  }
};
