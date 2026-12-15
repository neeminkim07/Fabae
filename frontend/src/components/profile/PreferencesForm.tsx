import { Sun, Moon, BellRing, MessageCircle, UserRoundPlus, UsersRound, Volume2, Palette, Check } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CHAT_THEMES, useThemeStore } from "@/stores/useThemeStore";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { notificationPreferencesService, type NotificationPreferences } from "@/services/notificationPreferencesService";
import { useNotificationStore } from "@/stores/useNotificationStore";
import { privacyService, type PrivacySettings } from "@/services/privacyService";
import { useSocketStore } from "@/stores/useSocketStore";

const PreferencesForm = () => {
  const { isDark, toggleTheme, chatTheme, setChatTheme } = useThemeStore();

  const [privacy, setPrivacy] = useState<PrivacySettings>({ storyVisibility: "friends", allowFriendRequests: true, showOnlineStatus: true });
  const [loadingPrivacy, setLoadingPrivacy] = useState(true);
  const [savingOnlineStatus, setSavingOnlineStatus] = useState(false);
  const { preferences, setPreferences } = useNotificationStore();
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [savingNotifications, setSavingNotifications] = useState(false);

  useEffect(() => {
    void notificationPreferencesService.get()
      .then(setPreferences)
      .catch(() => toast.error("Không tải được tùy chỉnh thông báo"))
      .finally(() => setLoadingNotifications(false));
  }, [setPreferences]);

  useEffect(() => {
    void privacyService.get()
      .then(setPrivacy)
      .catch(() => toast.error("Không tải được trạng thái online"))
      .finally(() => setLoadingPrivacy(false));
  }, []);

  const updateOnlineStatus = async (showOnlineStatus: boolean) => {
    setSavingOnlineStatus(true);
    try {
      setPrivacy(await privacyService.update({ showOnlineStatus }));
      useSocketStore.getState().socket?.emit("refresh-online-visibility");
      toast.success(showOnlineStatus ? "Người khác có thể thấy bạn đang online" : "Đã ẩn trạng thái online");
    } catch {
      toast.error("Không lưu được trạng thái online");
    } finally {
      setSavingOnlineStatus(false);
    }
  };

  const updateNotificationPreference = async (patch: Partial<NotificationPreferences>) => {
    setSavingNotifications(true);
    try {
      setPreferences(await notificationPreferencesService.update(patch));
      toast.success("Đã lưu tùy chỉnh thông báo");
    } catch {
      toast.error("Không lưu được tùy chỉnh thông báo");
    } finally {
      setSavingNotifications(false);
    }
  };

  return (
    <div className="space-y-4">
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sun className="h-5 w-5 text-primary" />
          Tuỳ chỉnh ứng dụng
        </CardTitle>
        <CardDescription>Cá nhân hoá trải nghiệm trò chuyện của bạn</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Dark Mode */}
        <div className="flex items-center justify-between">
          <div>
            <Label
              htmlFor="theme-toggle"
              className="text-base font-medium"
            >
              Chế độ tối
            </Label>
            <p className="text-sm text-muted-foreground">
              Chuyển đổi giữa giao diện sáng và tối
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Sun className="h-4 w-4 text-muted-foreground" />
            <Switch
              id="theme-toggle"
              checked={isDark}
              onCheckedChange={toggleTheme}
              className="data-[state=checked]:bg-primary"
            />
            <Moon className="h-4 w-4 text-muted-foreground" />
          </div>
        </div>

        {/* Colorful Chat Theme */}
        <div className="space-y-3 border-t border-border/70 pt-4">
          <div className="flex items-center gap-2">
            <Palette className="size-4 text-primary" />
            <div>
              <Label className="text-base font-medium">Chủ đề sắc màu</Label>
              <p className="text-sm text-muted-foreground">Chọn bảng màu tươi sáng cho khung chat và nút bấm</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CHAT_THEMES.map((theme) => {
              const active = chatTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setChatTheme(theme.id)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ${active ? "border-primary bg-accent text-foreground shadow-xs" : "border-border bg-background/60 hover:bg-muted/60"}`}
                >
                  <span
                    className="flex size-5 shrink-0 items-center justify-center rounded-full text-white shadow-xs"
                    style={{ background: theme.swatch }}
                  >
                    {active && <Check className="size-3 stroke-[3]" />}
                  </span>
                  <span className="truncate">{theme.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Online Status */}
        <div className="flex items-center justify-between">
          <div>
            <Label
              htmlFor="online-status"
              className="text-base font-medium"
            >
              Hiển thị trạng thái online
            </Label>
            <p className="text-sm text-muted-foreground">
              Cho phép người khác thấy khi bạn đang online
            </p>
          </div>
          <Switch
            id="online-status"
            checked={privacy.showOnlineStatus}
            disabled={loadingPrivacy || savingOnlineStatus}
            onCheckedChange={(checked) => void updateOnlineStatus(checked)}
            className="data-[state=checked]:bg-primary"
          />
        </div>
      </CardContent>
    </Card>
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><BellRing className="size-5 text-primary" />Tùy chỉnh thông báo</CardTitle>
        <CardDescription>Bật hoặc tắt banner và thông báo trình duyệt theo từng hoạt động. Chấm chưa đọc trong ứng dụng vẫn được lưu.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3"><MessageCircle className="mt-0.5 size-4 text-muted-foreground" /><div><Label htmlFor="notify-messages">Tin nhắn mới</Label><p className="text-sm text-muted-foreground">Thông báo khi có tin nhắn đến cuộc trò chuyện đang đóng.</p></div></div>
          <Switch id="notify-messages" checked={preferences.messages} disabled={loadingNotifications || savingNotifications} onCheckedChange={(checked) => void updateNotificationPreference({ messages: checked })} />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3"><UserRoundPlus className="mt-0.5 size-4 text-muted-foreground" /><div><Label htmlFor="notify-friend-requests">Lời mời kết bạn</Label><p className="text-sm text-muted-foreground">Thông báo khi có lời mời mới.</p></div></div>
          <Switch id="notify-friend-requests" checked={preferences.friendRequests} disabled={loadingNotifications || savingNotifications} onCheckedChange={(checked) => void updateNotificationPreference({ friendRequests: checked })} />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3"><UsersRound className="mt-0.5 size-4 text-muted-foreground" /><div><Label htmlFor="notify-friend-activity">Hoạt động kết bạn</Label><p className="text-sm text-muted-foreground">Thông báo khi lời mời được chấp nhận hoặc từ chối.</p></div></div>
          <Switch id="notify-friend-activity" checked={preferences.friendActivity} disabled={loadingNotifications || savingNotifications} onCheckedChange={(checked) => void updateNotificationPreference({ friendActivity: checked })} />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3"><Volume2 className="mt-0.5 size-4 text-muted-foreground" /><div><Label htmlFor="notify-sound">Âm báo</Label><p className="text-sm text-muted-foreground">Phát tiếng ping khi hiện thông báo trong ứng dụng.</p></div></div>
          <Switch id="notify-sound" checked={preferences.sound} disabled={loadingNotifications || savingNotifications} onCheckedChange={(checked) => void updateNotificationPreference({ sound: checked })} />
        </div>
      </CardContent>
    </Card>
    </div>
  );
};

export default PreferencesForm;
