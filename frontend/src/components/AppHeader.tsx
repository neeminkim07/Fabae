import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { Bell, Bookmark, Bot, Check, ChevronDown, ClipboardList, FileWarning, House, LayoutDashboard, LogOut, MessageCircle, Palette, UserRoundCog, Users, UsersRound } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import UserAvatar from "@/components/chat/UserAvatar";
import NotificationItem from "@/components/notifications/NotificationItem";
import { useAuthStore } from "@/stores/useAuthStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { useChatStore } from "@/stores/useChatStore";
import { useNotificationStore } from "@/stores/useNotificationStore";
import { useThemeStore, CHAT_THEMES } from "@/stores/useThemeStore";
import { notificationService } from "@/services/notificationService";
import { privacyService, privacyUpdatedEvent, type PrivacySettings } from "@/services/privacyService";
import type { StoryAudience } from "@/services/storyService";

type HeaderContextValue = {
  audience: StoryAudience;
  selected: string[];
};
const HeaderContext = createContext<HeaderContextValue>({ audience: "everyone", selected: [] });
export const useAppHeader = () => useContext(HeaderContext);

export default function AppHeader({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { user, signOut } = useAuthStore();
  const { friends, getFriends, unreadFriendRequestIds, getAllFriendRequests } = useFriendStore();
  const { conversations, fetchConversations } = useChatStore();
  const { notifications, unreadCount, loadNotifications } = useNotificationStore();
  const { chatTheme, setChatTheme, isDark, toggleTheme, previewTheme, exitThemePreview } = useThemeStore();
  const [audience, setAudience] = useState<StoryAudience>("everyone");
  const [privateMode, setPrivateMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (!user?._id) return;
    void getFriends().catch(() => undefined);
    void fetchConversations().catch(() => undefined);
    void loadNotifications().catch(() => undefined);
    void getAllFriendRequests().catch(() => undefined);
  }, [user?._id, getFriends, fetchConversations, loadNotifications, getAllFriendRequests]);

  useEffect(() => {
    let active = true;
    const apply = (privacy: PrivacySettings) => {
      if (!active) return;
      const isPrivate = privacy.storyVisibility === "private";
      setPrivateMode(isPrivate);
      if (isPrivate) setAudience("private");
    };
    void privacyService.get().then(apply).catch(() => undefined);
    const update = (event: Event) => apply((event as CustomEvent<PrivacySettings>).detail);
    window.addEventListener(privacyUpdatedEvent, update);
    return () => { active = false; window.removeEventListener(privacyUpdatedEvent, update); };
  }, [user?._id]);

  if (!user) return <>{children}</>;

  const unreadChats = conversations.filter((conversation) => (conversation.unreadCounts?.[user._id] ?? 0) > 0);
  const unread = unreadCount + unreadFriendRequestIds.length + unreadChats.length;

  return <HeaderContext.Provider value={{ audience, selected }}>
    <div className="home-dashboard app-site-shell">
      <header className="home-header app-global-header">
        <Link to="/" className="home-brand"><img src="/logo.svg" alt="" />Fabae</Link>
        <div className="home-controls">
          <Link className="home-control" to="/themes"><Palette size={18} /> Cửa hàng giao diện</Link>
          <div className="home-friend-count" title="Số bạn hiện tại và giới hạn 20"><Users size={20} /><span>{friends.length}/20</span></div>
          <span className="home-divider" />
          <Popover>
            <PopoverTrigger className="home-control"><span>{audience === "everyone" ? "Everyone" : audience === "private" ? "Chỉ mình tôi" : `Đã chọn ${selected.length}`}</span><ChevronDown size={16} /></PopoverTrigger>
            <PopoverContent align="center" className="home-popover">
              <strong>Ai được xem ảnh?</strong>
              <button className="home-option" disabled={privateMode} onClick={() => setAudience("everyone")}>Everyone {audience === "everyone" && <Check size={16} />}</button>
              <button className="home-option" disabled={privateMode} onClick={() => setAudience("selected")}>Chọn bạn bè {audience === "selected" && <Check size={16} />}</button>
              {audience === "selected" && <div className="home-select-friends">{friends.map((friend) => <label key={friend._id}>
                <input type="checkbox" checked={selected.includes(friend._id)} onChange={() => setSelected((current) => current.includes(friend._id) ? current.filter((id) => id !== friend._id) : [...current, friend._id])} />{friend.displayName}
              </label>)}</div>}
              <button className="home-option" onClick={() => setAudience("private")}>Chỉ mình tôi {audience === "private" && <Check size={16} />}</button>
            </PopoverContent>
          </Popover>
          <span className="home-divider" />
          <Popover>
            <PopoverTrigger className="home-control"><Palette size={18} />Chủ đề</PopoverTrigger>
            <PopoverContent align="end" className="home-popover">
              <strong>Màu giao diện</strong>
              <div className="home-theme-grid">{CHAT_THEMES.map((theme) => <button key={theme.id} className="home-theme-option" aria-pressed={chatTheme === theme.id} onClick={() => setChatTheme(theme.id)}>
                <span style={{ background: theme.swatch }}>{chatTheme === theme.id && <Check size={14} />}</span>{theme.label}
              </button>)}</div>
              <button className="home-option" onClick={toggleTheme}>{isDark ? "Chuyển nền sáng" : "Chuyển nền tối"}</button>
            </PopoverContent>
          </Popover>
        </div>
        <div className="home-account">
          <Popover>
            <PopoverTrigger className="home-icon-button" aria-label="Thông báo" onClick={() => { void loadNotifications().catch(() => undefined); }}>
              <Bell size={22} />{unread > 0 && <span className="home-alert-dot" />}
            </PopoverTrigger>
            <PopoverContent align="end" className="home-notification-popover">
              <div className="notification-popover-heading"><strong>Thông báo</strong><span className="notification-unread-dot" hidden={!unread} /></div>
              {unreadFriendRequestIds.length > 0 && <Link className="notification-chat" to="/notifications?tab=friends"><span className="notification-item-icon"><Users size={19} /></span><span><strong>Lời mời kết bạn</strong><small>{unreadFriendRequestIds.length} lời mời mới</small></span></Link>}
              {unreadChats.slice(0, 2).map((conversation) => <Link key={conversation._id} className="notification-chat" to={`/chat?conversation=${conversation._id}`}>
                <span className="notification-item-icon"><MessageCircle size={19} /></span><span><strong>{conversation.type === "group" ? conversation.group?.name : conversation.participants.find((person) => person._id !== user._id)?.displayName ?? "Tin nhắn mới"}</strong><small>{conversation.unreadCounts[user._id]} tin nhắn mới</small></span>
              </Link>)}
              {notifications.slice(0, 3).map((item) => <NotificationItem key={item._id} item={item} onOpen={() => {
                if (!item.readAt) void notificationService.markRead(item._id).then(() => loadNotifications()).catch(() => undefined);
              }} />)}
              {!notifications.length && !unreadChats.length && !unreadFriendRequestIds.length && <p className="home-notice">Bạn chưa có thông báo mới.</p>}
              <Link className="notification-popover-footer" to="/notifications">Xem tất cả thông báo</Link>
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger className="home-user-button"><UserAvatar type="chat" name={user.displayName} avatarUrl={user.avatarUrl} /><span>{user.displayName}</span><ChevronDown size={15} /></PopoverTrigger>
            <PopoverContent align="end" className="home-popover home-account-popover">
              <div className="home-account-menu-heading"><UserAvatar type="chat" name={user.displayName} avatarUrl={user.avatarUrl} /><span><strong>{user.displayName}</strong><small>{user.username}</small></span></div>
              <div className="home-account-menu-section">
                <p className="home-account-menu-label">DÀNH CHO NGƯỜI DÙNG</p>
                <div className="home-account-menu-links">
                  <Link className="home-option" to="/"><House size={16} /> Trang chủ</Link>
                  <Link className="home-option" to="/library"><Bookmark size={16} /> Thư viện ảnh</Link>
                  <Link className="home-option" to="/ai"><Bot size={16} /> Fabae AI</Link>
                  <Link className="home-option" to="/themes"><Palette size={16} /> Cửa hàng giao diện</Link>
                  <Link className="home-option" to="/profile"><UserRoundCog size={16} /> Hồ sơ &amp; Cài đặt</Link>
                  <Link className="home-option" to="/notifications?tab=friends"><UsersRound size={16} /> Lời mời kết bạn</Link>
                </div>
              </div>
              {user.role === "admin" && <div className="home-account-menu-section home-account-admin-section">
                <p className="home-account-menu-label">QUẢN TRỊ VIÊN</p>
                <div className="home-account-menu-links">
                  <Link className="home-option" to="/admin"><LayoutDashboard size={16} /> Tổng quan</Link>
                  <Link className="home-option" to="/admin/themes"><Palette size={16} /> Quản lý cửa hàng giao diện</Link>
                  <Link className="home-option" to="/admin/users"><Users size={16} /> Quản lý người dùng</Link>
                  <Link className="home-option" to="/admin/reports"><FileWarning size={16} /> Báo cáo</Link>
                  <Link className="home-option" to="/admin/audit-logs"><ClipboardList size={16} /> Nhật ký hoạt động</Link>
                </div>
              </div>}
              <button className="home-option home-account-logout" onClick={() => void signOut().then(() => navigate("/signin"))}><LogOut size={16} /> Đăng xuất</button>
            </PopoverContent>
          </Popover>
        </div>
      </header>
      {previewTheme && <aside className="home-theme-preview-strip" role="status">
        <span className="home-theme-preview-dot" />
        <span><strong>Đang xem trước {previewTheme.name}</strong><small>Giao diện này đang áp dụng tạm trên Fabae.</small></span>
        <Link to="/themes">Quay lại cửa hàng</Link>
        <button type="button" onClick={exitThemePreview}>Thoát xem trước</button>
      </aside>}
      {children}
    </div>
  </HeaderContext.Provider>;
}
