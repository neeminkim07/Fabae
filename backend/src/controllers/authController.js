import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { query } from "../libs/db.js";
import { mapUser } from "../utils/dbMappers.js";

const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_TTL = 14 * 24 * 60 * 60 * 1000;
const cookieBaseOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
};
const cookieOptions = {
  ...cookieBaseOptions,
  maxAge: REFRESH_TOKEN_TTL,
};

const createAccessToken = (userId) => jwt.sign(
  { userId: String(userId) },
  process.env.ACCESS_TOKEN_SECRET,
  { expiresIn: ACCESS_TOKEN_TTL },
);

export const signUp = async (req, res) => {
  try {
    const { username, password, email, firstName, lastName } = req.body;
    if (!username || !password || !email || !firstName || !lastName) {
      return res.status(400).json({ message: "Vui lòng điền đầy đủ thông tin" });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();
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
      `INSERT INTO users (username, hashed_password, email, display_name)
       VALUES ($1, $2, $3, $4)`,
      [normalizedUsername, hashedPassword, normalizedEmail, `${lastName.trim()} ${firstName.trim()}`],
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
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: "Thiếu username hoặc password." });
    }

    const result = await query(
      "SELECT * FROM users WHERE username = $1",
      [username.trim().toLowerCase()],
    );
    const row = result.rows[0];
    if (!row || !(await bcrypt.compare(password, row.hashed_password))) {
      return res.status(401).json({ message: "Username hoặc password không chính xác" });
    }

    const refreshToken = crypto.randomBytes(64).toString("hex");
    await query(
      "INSERT INTO sessions (user_id, refresh_token, expires_at) VALUES ($1, $2, $3)",
      [row.id, refreshToken, new Date(Date.now() + REFRESH_TOKEN_TTL)],
    );
    res.cookie("refreshToken", refreshToken, cookieOptions);
    return res.status(200).json({
      message: `User ${row.display_name} đã đăng nhập!`,
      accessToken: createAccessToken(row.id),
    });
  } catch (error) {
    console.error("Lỗi khi gọi signIn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const signOut = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) await query("DELETE FROM sessions WHERE refresh_token = $1", [token]);
    res.clearCookie("refreshToken", cookieBaseOptions);
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi gọi signOut", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) return res.status(401).json({ message: "Token không tồn tại." });

    const result = await query(
      "SELECT user_id FROM sessions WHERE refresh_token = $1 AND expires_at > NOW()",
      [token],
    );
    const session = result.rows[0];
    if (!session) return res.status(403).json({ message: "Token không hợp lệ hoặc đã hết hạn" });

    return res.status(200).json({ accessToken: createAccessToken(session.user_id) });
  } catch (error) {
    console.error("Lỗi khi gọi refreshToken", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
