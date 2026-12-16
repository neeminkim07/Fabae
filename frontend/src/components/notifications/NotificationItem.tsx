import { Bell, Image, UserRoundCheck } from "lucide-react";
import { Link } from "react-router";
import UserAvatar from "@/components/chat/UserAvatar";
import type { AppNotification } from "@/types/user";

export function notificationCategory(item: AppNotification): "stories" | "friends" | "activity" {
  if (item.type.startsWith("story")) return "stories";
  if (item.type.startsWith("friend")) return "friends";
  return "activity";
}

export function notificationDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export default function NotificationItem({ item, onOpen }: { item: AppNotification; onOpen?: () => void }) {
  const category = notificationCategory(item);
  const Icon = category === "stories" ? Image : category === "friends" ? UserRoundCheck : Bell;
  return <Link className={`notification-item${item.readAt ? "" : " is-unread"}`}
    to={category === "stories" ? "/" : category === "friends" ? "/notifications?tab=friends" : "/notifications?tab=all"} onClick={onOpen}>
    <span className="notification-item-icon">
      {item.actor ? <UserAvatar type="chat" name={item.actor.displayName} avatarUrl={item.actor.avatarUrl ?? undefined} /> : <Icon size={19} />}
    </span>
    <span className="notification-item-copy"><strong>{item.message}</strong><small>{notificationDate(item.createdAt)}</small></span>
    {!item.readAt && <span className="notification-unread-dot" aria-label="Chưa đọc" />}
  </Link>;
}
