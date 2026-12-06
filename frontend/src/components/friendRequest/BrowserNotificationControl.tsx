import { useEffect, useState } from "react";
import { BellOff, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { pushService } from "@/services/pushService";

const BrowserNotificationControl = () => {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [pushSupported, setPushSupported] = useState<boolean | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      if (!("Notification" in window)) {
        setPermission("unsupported");
        setPushSupported(false);
        return;
      }
      setPermission(Notification.permission);

      const supportsPush = "serviceWorker" in navigator && "PushManager" in window;
      setPushSupported(supportsPush);
      if (!supportsPush) return;

      try {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await pushService.syncExistingSubscription(subscription);
          if (!cancelled) setSubscribed(true);
        }
      } catch (error) {
        console.warn("Không đồng bộ được đăng ký Web Push", error);
      }
    };
    void initialize();
    return () => { cancelled = true; };
  }, []);

  const enableNotifications = async () => {
    setLoading(true);
    try {
      const granted = permission === "granted" || await Notification.requestPermission() === "granted";
      setPermission(Notification.permission);
      if (!granted) return;

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      await pushService.subscribe(registration);
      setSubscribed(true);
      toast.success("Đã bật thông báo Web Push");
    } catch (error) {
      console.error("Không thể bật thông báo Web Push", error);
      toast.error("Không bật được thông báo. Hãy kiểm tra cấu hình máy chủ rồi thử lại.");
    } finally {
      setLoading(false);
    }
  };

  const disableNotifications = async () => {
    setLoading(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) await pushService.unsubscribe(subscription);
      setSubscribed(false);
      toast.success("Đã tắt thông báo Web Push");
    } catch (error) {
      console.error("Không thể tắt thông báo Web Push", error);
      toast.error("Không tắt được thông báo. Hãy thử lại.");
    } finally {
      setLoading(false);
    }
  };

  if (permission === "unsupported" || pushSupported === false) {
    return <span className="text-sm text-muted-foreground">Trình duyệt không hỗ trợ</span>;
  }

  if (permission === "denied") {
    return <span className="text-sm text-muted-foreground">Bị chặn trong cài đặt trình duyệt</span>;
  }

  if (pushSupported === null) return <span className="text-sm text-muted-foreground">Đang kiểm tra...</span>;

  if (subscribed) {
    return (
      <Button size="sm" variant="outline" onClick={disableNotifications} disabled={loading}>
        <BellOff className="size-4" />
        {loading ? "Đang tắt..." : "Tắt thông báo đẩy"}
      </Button>
    );
  }

  return (
    <Button size="sm" variant="outline" onClick={enableNotifications} disabled={loading}>
      <BellRing className="size-4" />
      {loading ? "Đang bật..." : "Bật thông báo đẩy"}
    </Button>
  );
};

export default BrowserNotificationControl;
