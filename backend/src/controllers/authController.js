import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { query, withTransaction } from "../libs/db.js";
import { mapUser } from "../utils/dbMappers.js";
import { io } from "../socket/index.js";

const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_TTL = 14 * 24 * 60 * 60 * 1000;
const DUMMY_PASSWORD_HASH = bcrypt.hash("fabae-invalid-user-timing-value", 10);
const cookieBaseOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.AUTH_COOKIE_CROSS_SITE === "true" && process.env.NODE_ENV === "production" ? "none" : "lax",
};
const cookieOptions = {
  ...cookieBaseOptions,
  maxAge: REFRESH_TOKEN_TTL,
};

const createAccessToken = (userId, sessionId) => jwt.sign(
  { userId: String(userId), sessionId: String(sessionId) },
  process.env.ACCESS_TOKEN_SECRET,
  { expiresIn: ACCESS_TOKEN_TTL },
);

const hashRefreshToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
const hashPasswordResetToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export const requestPasswordReset = async (req, res) => {
  if (process.env.NODE_ENV === "production") {
    return res.status(503).json({ message: "Dịch vụ gửi email đặt lại mật khẩu chưa được cấu hình" });
  }
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Email không hợp lệ" });
  }

  try {
    const result = await query("SELECT id FROM users WHERE email = $1 AND is_suspended = FALSE", [email]);
    let resetUrl;
    if (result.rows[0]) {
      const token = crypto.randomBytes(32).toString("base64url");
      await withTransaction(async (client) => {
        await client.query(
          "UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL",
          [result.rows[0].id],
        );
        await client.query(
          `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
           VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
          [result.rows[0].id, hashPasswordResetToken(token)],
        );
      });
      if (process.env.NODE_ENV !== "production") {
        const baseUrl = process.env.CLIENT_URL || "http://localhost:5173";
        const url = new URL("/reset-password", baseUrl);
        url.searchParams.set("token", token);
        resetUrl = url.toString();
      }
    }

    return res.status(200).json({
      message: "Nếu email thuộc một tài khoản đang hoạt động, hướng dẫn đặt lại mật khẩu sẽ được gửi.",
      ...(resetUrl ? { developmentResetUrl: resetUrl } : {}),
    });
  } catch (error) {
    console.error("Lỗi khi tạo yêu cầu đặt lại mật khẩu", error);
    return res.status(500).json({ message: "Không thể xử lý yêu cầu lúc này" });
  }
};

export const resetPassword = async (req, res) => {
  const { token, newPassword } = req.body ?? {};
  if (typeof token !== "string" || !/^[\da-zA-Z_-]{40,48}$/.test(token)) {
    return res.status(400).json({ message: "Liên kết đặt lại không hợp lệ hoặc đã hết hạn" });
  }
  if (typeof newPassword !== "string" || newPassword.length < 6 || Buffer.byteLength(newPassword, "utf8") > 72) {
    return res.status(400).json({ message: "Mật khẩu mới phải có ít nhất 6 ký tự và tối đa 72 byte UTF-8" });
  }

  try {
    const result = await withTransaction(async (client) => {
      const selected = await client.query(
        `SELECT id, user_id FROM password_reset_tokens
         WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
         FOR UPDATE`,
        [hashPasswordResetToken(token)],
      );
      const reset = selected.rows[0];
      if (!reset) return { invalid: true };

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await client.query("UPDATE users SET hashed_password = $1, updated_at = NOW() WHERE id = $2", [hashedPassword, reset.user_id]);
      await client.query(
        "UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL",
        [reset.user_id],
      );
      const deletedSessions = await client.query("DELETE FROM sessions WHERE user_id = $1 RETURNING id", [reset.user_id]);
      return { invalid: false, revokedSessionIds: deletedSessions.rows.map((row) => String(row.id)) };
    });
    if (result.invalid) return res.status(400).json({ message: "Liên kết đặt lại không hợp lệ hoặc đã hết hạn" });
    for (const sessionId of result.revokedSessionIds) io.in(`session:${sessionId}`).disconnectSockets(true);
    return res.status(200).json({ message: "Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới." });
  } catch (error) {
    console.error("Lỗi khi đặt lại mật khẩu", error);
    return res.status(500).json({ message: "Không thể đặt lại mật khẩu lúc này" });
  }
};

export const signUp = async (req, res) => {
  try {
    const { username, password, email, firstName, lastName, acceptedTerms } = req.body ?? {};
    if ([username, password, email, firstName, lastName].some((value) => typeof value !== "string")) {
      return res.status(400).json({ message: "Vui lòng điền đầy đủ thông tin" });
    }
    if (acceptedTerms !== true) return res.status(400).json({ message: "Bạn cần đồng ý Điều khoản dịch vụ và Chính sách bảo mật" });

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedFirstName = firstName.trim();
    const normalizedLastName = lastName.trim();
    if (!/^[a-z0-9_.]{3,40}$/.test(normalizedUsername)) {
      return res.status(400).json({ message: "Username chỉ gồm chữ thường, số, dấu chấm hoặc gạch dưới (3–40 ký tự)" });
    }
    if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ message: "Email không hợp lệ" });
    }
    if (!normalizedFirstName || normalizedFirstName.length > 80 || !normalizedLastName || normalizedLastName.length > 80) {
      return res.status(400).json({ message: "Họ và tên phải có từ 1 đến 80 ký tự" });
    }
    if (password.length < 6 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ message: "Mật khẩu phải có ít nhất 6 ký tự và tối đa 72 byte UTF-8" });
    }
    const existing = await query(
      "SELECT username, email FROM users WHERE username = $1 OR email = $2 LIMIT 1",
      [normalizedUsername, normalizedEmail],
    );
    if (existing.rows.some((row) => row.username === normalizedUsername)) {
      return res.status(409).json({ message: "username đã tồn tại" });
    }
    if (existing.rows.some((row) => row.email === normalizedEmail)) {
      return res.status(409).json({ message: "email đã được sử dụng" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await query(
      `INSERT INTO users (username, hashed_password, email, display_name, terms_accepted_at)
       VALUES ($1, $2, $3, $4, NOW())`,
      [normalizedUsername, hashedPassword, normalizedEmail, `${normalizedLastName} ${normalizedFirstName}`],
    );
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi gọi signUp", error);
    if (error.code === "23505") return res.status(409).json({ message: "Username hoặc email đã tồn tại" });
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const signIn = async (req, res) => {
  try {
    const identifier = req.body?.identifier ?? req.body?.username;
    const { password } = req.body ?? {};
    if (typeof identifier !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Thiếu email/username hoặc mật khẩu." });
    }

    const normalizedIdentifier = identifier.trim().toLowerCase();
    if (!normalizedIdentifier || normalizedIdentifier.length > 254 || !password || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(401).json({ message: "Email/username hoặc mật khẩu không chính xác" });
    }

    const result = await query(
      "SELECT * FROM users WHERE username = $1 OR email = $1 LIMIT 1",
      [normalizedIdentifier],
    );
    const row = result.rows[0];
    const passwordMatches = await bcrypt.compare(password, row?.hashed_password ?? await DUMMY_PASSWORD_HASH);
    if (!row || !passwordMatches) {
      return res.status(401).json({ message: "Email/username hoặc mật khẩu không chính xác" });
    }
    if (row.is_suspended) {
      return res.status(403).json({ message: "Tài khoản này đã bị khóa. Hãy liên hệ quản trị viên." });
    }

    const refreshToken = crypto.randomBytes(64).toString("hex");
    const sessionResult = await query(
      "INSERT INTO sessions (user_id, refresh_token, expires_at) VALUES ($1, $2, $3) RETURNING id",
      [row.id, hashRefreshToken(refreshToken), new Date(Date.now() + REFRESH_TOKEN_TTL)],
    );
    const sessionId = sessionResult.rows[0].id;
    res.cookie("refreshToken", refreshToken, cookieOptions);
    return res.status(200).json({
      message: `User ${row.display_name} đã đăng nhập!`,
      accessToken: createAccessToken(row.id, sessionId),
    });
  } catch (error) {
    console.error("Lỗi khi gọi signIn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const signOut = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (typeof token === "string" && /^[\da-f]{128}$/i.test(token)) {
      const deleted = await query(
        "DELETE FROM sessions WHERE refresh_token = ANY($1::text[]) RETURNING id",
        [[token, hashRefreshToken(token)]],
      );
      for (const row of deleted.rows) io.in(`session:${row.id}`).disconnectSockets(true);
    }
    res.clearCookie("refreshToken", cookieBaseOptions);
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi gọi signOut", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== "string" || typeof newPassword !== "string"
    || Buffer.byteLength(currentPassword, "utf8") > 72) {
    return res.status(400).json({ message: "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới" });
  }
  if (newPassword.length < 6 || Buffer.byteLength(newPassword, "utf8") > 72) {
    return res.status(400).json({ message: "Mật khẩu mới phải có ít nhất 6 ký tự và tối đa 72 byte UTF-8" });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ message: "Mật khẩu mới phải khác mật khẩu hiện tại" });
  }

  try {
    const result = await withTransaction(async (client) => {
      const selected = await client.query("SELECT hashed_password FROM users WHERE id = $1 FOR UPDATE", [req.user._id]);
      const account = selected.rows[0];
      if (!account || !(await bcrypt.compare(currentPassword, account.hashed_password))) return { invalid: true };
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await client.query("UPDATE users SET hashed_password = $1, updated_at = NOW() WHERE id = $2", [hashedPassword, req.user._id]);
      const deletedSessions = await client.query(
        "DELETE FROM sessions WHERE user_id = $1 AND id <> $2 RETURNING id",
        [req.user._id, req.sessionId],
      );
      await client.query("UPDATE sessions SET updated_at = NOW() WHERE id = $1 AND user_id = $2", [req.sessionId, req.user._id]);
      return { invalid: false, revokedSessionIds: deletedSessions.rows.map((row) => String(row.id)) };
    });
    if (result.invalid) return res.status(401).json({ message: "Mật khẩu hiện tại không chính xác" });
    for (const sessionId of result.revokedSessionIds) io.in(`session:${sessionId}`).disconnectSockets(true);
    return res.status(200).json({ message: "Đổi mật khẩu thành công. Các phiên khác đã được đăng xuất." });
  } catch (error) {
    console.error("Lỗi khi đổi mật khẩu", error);
    return res.status(500).json({ message: "Không thể đổi mật khẩu lúc này" });
  }
};

export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (typeof token !== "string" || !/^[\da-f]{128}$/i.test(token)) {
      return res.status(401).json({ message: "Token không tồn tại hoặc không hợp lệ." });
    }

    const hashedToken = hashRefreshToken(token);
    const result = await query(
      `SELECT s.id, s.user_id, s.refresh_token FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.refresh_token = ANY($1::text[]) AND s.expires_at > NOW() AND u.is_suspended = FALSE`,
      [[hashedToken, token]],
    );
    const session = result.rows[0];
    if (!session) return res.status(403).json({ message: "Token không hợp lệ hoặc đã hết hạn" });

    if (session.refresh_token === token) {
      await query(
        "UPDATE sessions SET refresh_token = $1, updated_at = NOW() WHERE id = $2 AND refresh_token = $3",
        [hashedToken, session.id, token],
      );
    }

    return res.status(200).json({ accessToken: createAccessToken(session.user_id, session.id) });
  } catch (error) {
    console.error("Lỗi khi gọi refreshToken", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
