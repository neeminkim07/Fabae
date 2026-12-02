import { createRequire } from "node:module";
import { query } from "../libs/db.js";

const require = createRequire(import.meta.url);
const webpush = require("web-push");

export const getVapidPublicKey = () => process.env.VAPID_PUBLIC_KEY ?? "";

export const isPushConfigured = () => Boolean(
  process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT,
);

export const sendPushToUser = async (userId, payload, category = "messages") => {
  if (!isPushConfigured()) return;

  const preferenceColumn = {
    messages: "notify_messages",
    friendRequests: "notify_friend_requests",
    friendActivity: "notify_friend_activity",
  }[category];
  if (!preferenceColumn) return;

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT,
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY,
  );

  const { rows } = await query(
    `SELECT ps.id, ps.endpoint, ps.p256dh, ps.auth FROM push_subscriptions ps
     JOIN users u ON u.id = ps.user_id
     WHERE ps.user_id = $1 AND u.${preferenceColumn} = TRUE`,
    [userId],
  );

  await Promise.all(rows.map(async (row) => {
    const subscription = {
      endpoint: row.endpoint,
      keys: { p256dh: row.p256dh, auth: row.auth },
    };
    try {
      await webpush.sendNotification(subscription, JSON.stringify(payload), { TTL: 60 * 60 });
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) {
        await query("DELETE FROM push_subscriptions WHERE id = $1", [row.id]);
      } else {
        console.error("Gửi Web Push không thành công", error.message);
      }
    }
  }));
};
