import { query } from "../libs/db.js";
import { getVapidPublicKey, isPushConfigured } from "../services/pushService.js";

export const getPushPublicKey = (_req, res) => {
  if (!isPushConfigured()) {
    return res.status(503).json({ message: "Web Push chưa được cấu hình trên máy chủ" });
  }
  return res.status(200).json({ publicKey: getVapidPublicKey() });
};

export const savePushSubscription = async (req, res) => {
  const endpoint = req.body?.endpoint;
  const p256dh = req.body?.keys?.p256dh;
  const auth = req.body?.keys?.auth;
  try {
    const parsedEndpoint = new URL(endpoint);
    if (parsedEndpoint.protocol !== "https:" || typeof p256dh !== "string" || typeof auth !== "string" || !p256dh || !auth) {
      return res.status(400).json({ message: "Thông tin đăng ký Web Push không hợp lệ" });
    }

    await query(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (endpoint) DO UPDATE SET
         user_id = EXCLUDED.user_id,
         p256dh = EXCLUDED.p256dh,
         auth = EXCLUDED.auth,
         updated_at = NOW()`,
      [req.user._id, parsedEndpoint.href, p256dh, auth],
    );
    return res.sendStatus(204);
  } catch (error) {
    if (error instanceof TypeError) return res.status(400).json({ message: "Endpoint Web Push không hợp lệ" });
    console.error("Lỗi khi lưu đăng ký Web Push", error);
    return res.status(500).json({ message: "Không thể lưu đăng ký thông báo" });
  }
};

export const deletePushSubscription = async (req, res) => {
  const endpoint = req.body?.endpoint;
  if (typeof endpoint !== "string" || !endpoint) {
    return res.status(400).json({ message: "Thiếu endpoint đăng ký" });
  }
  try {
    await query(
      "DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2",
      [req.user._id, endpoint],
    );
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi xóa đăng ký Web Push", error);
    return res.status(500).json({ message: "Không thể tắt thông báo" });
  }
};
