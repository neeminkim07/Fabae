import { Bell, CheckCheck, XCircle } from "lucide-react";
import { useNotificationStore } from "@/stores/useNotificationStore";

const NotificationList = () => {
  const notifications = useNotificationStore((state) => state.notifications);

  if (notifications.length === 0) {
    return <p className="text-sm text-muted-foreground">Bạn chưa có thông báo nào.</p>;
  }

  return (
    <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
      {notifications.map((notification) => (
        <div
          key={notification._id}
          className={`flex items-start gap-3 rounded-lg border p-3 ${notification.readAt ? "border-border bg-background" : "border-primary/30 bg-primary/5"}`}
        >
          <span className="mt-0.5 rounded-full bg-muted p-2">
            {notification.type === "friend_request_accepted" ? (
              <CheckCheck className="size-4 text-primary" />
            ) : notification.type === "friend_request_declined" ? (
              <XCircle className="size-4 text-destructive" />
            ) : (
              <Bell className="size-4 text-primary" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{notification.message}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {new Date(notification.createdAt).toLocaleString("vi-VN")}
            </p>
          </div>
          {!notification.readAt && <span className="mt-1 size-2 shrink-0 rounded-full bg-destructive" />}
        </div>
      ))}
    </div>
  );
};

export default NotificationList;
