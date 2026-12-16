import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Bell, BellRing, CheckCheck, MessageCircle, Settings2, Users, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import UserAvatar from "@/components/chat/UserAvatar";
import NotificationItem, { notificationCategory, notificationDate } from "@/components/notifications/NotificationItem";
import BrowserNotificationControl from "@/components/friendRequest/BrowserNotificationControl";
import { notificationService } from "@/services/notificationService";
import { notificationPreferencesService, type NotificationPreferences } from "@/services/notificationPreferencesService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { useNotificationStore } from "@/stores/useNotificationStore";
import type { AppNotification } from "@/types/user";
import "./notifications-page.css";

const tabs = [
  { id: "all", label: "Tất cả", icon: Bell },
  { id: "unread", label: "Chưa đọc", icon: BellRing },
  { id: "messages", label: "Tin nhắn", icon: MessageCircle },
  { id: "stories", label: "Ảnh", icon: ImageIcon },
  { id: "friends", label: "Bạn bè", icon: Users },
  { id: "settings", label: "Cài đặt", icon: Settings2 },
] as const;
type Tab = typeof tabs[number]["id"];

export default function NotificationsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (tabs.find((item) => item.id === params.get("tab"))?.id ?? "all") as Tab;
  const { user } = useAuthStore();
  const { conversations, fetchConversations } = useChatStore();
  const { receivedList, sentList, unreadFriendRequestIds, getAllFriendRequests, markFriendRequestsRead, acceptRequest, declineRequest, loading: friendBusy } = useFriendStore();
  const { notifications: liveNotifications, loadNotifications, markNotificationsRead, preferences, setPreferences } = useNotificationStore();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requestTab, setRequestTab] = useState<"received" | "sent">("received");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    void notificationService.getPage().then((page) => {
      if (active) { setItems(page.notifications); setCursor(page.nextCursor); }
    }).catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    void getAllFriendRequests().catch(() => undefined);
    void loadNotifications().catch(() => undefined);
    void fetchConversations();
    void notificationPreferencesService.get().then(setPreferences).catch(() => undefined);
    return () => { active = false; };
  }, [attempt, getAllFriendRequests, fetchConversations, loadNotifications, setPreferences, user?._id]);

  useEffect(() => {
    if (loading || !liveNotifications.length) return;
    setItems((current) => {
      const newestId = current[0]?._id;
      const incoming = liveNotifications.filter((item) => !current.some((entry) => entry._id === item._id)
        && (!newestId || BigInt(item._id) > BigInt(newestId)));
      return incoming.length ? [...incoming, ...current] : current;
    });
  }, [liveNotifications, loading]);

  useEffect(() => {
    if (tab === "friends") markFriendRequestsRead();
  }, [tab, receivedList, markFriendRequestsRead]);

  const markOne = useCallback(async (item: AppNotification) => {
    if (item.readAt) return;
    try {
      const readAt = await notificationService.markRead(item._id);
      setItems((current) => current.map((entry) => entry._id === item._id ? { ...entry, readAt } : entry));
      void loadNotifications().catch(() => undefined);
    } catch { toast.error("Không cập nhật được thông báo"); }
  }, [loadNotifications]);
  const markAll = async () => {
    setBusy(true);
    try {
      await markNotificationsRead();
      const readAt = new Date().toISOString();
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? readAt })));
      toast.success("Đã đánh dấu hoạt động là đã đọc");
    } catch { toast.error("Không cập nhật được thông báo"); }
    finally { setBusy(false); }
  };
  const more = async () => {
    if (!cursor) return;
    setBusy(true);
    try {
      const page = await notificationService.getPage(cursor);
      setItems((current) => [...current, ...page.notifications.filter((item) => !current.some((entry) => entry._id === item._id))]);
      setCursor(page.nextCursor);
    } catch { toast.error("Không tải được thông báo cũ"); }
    finally { setBusy(false); }
  };
  const respond = async (id: string, accept: boolean) => {
    try {
      if (accept) await acceptRequest(id);
      else await declineRequest(id);
      toast.success(accept ? "Đã chấp nhận lời mời" : "Đã từ chối lời mời");
    } catch { toast.error("Không xử lý được lời mời"); }
  };
  const updatePreference = async (key: keyof NotificationPreferences) => {
    setSaving(true);
    try { setPreferences(await notificationPreferencesService.update({ [key]: !preferences[key] })); }
    catch { toast.error("Không lưu được cài đặt"); }
    finally { setSaving(false); }
  };
  const unreadChats = conversations.filter((conversation) => user && (conversation.unreadCounts?.[user._id] ?? 0) > 0);
  const visibleItems = items.filter((item) => tab === "unread" ? !item.readAt
    : tab === "stories" ? notificationCategory(item) === "stories"
    : tab === "friends" ? notificationCategory(item) === "friends"
    : tab === "all");
  const showChats = tab === "all" || tab === "unread" || tab === "messages";
  const showRequests = tab === "all" || tab === "unread" || tab === "friends";
  const requests = requestTab === "received" ? receivedList : sentList;
  const unreadActivityCount = items.filter((item) => !item.readAt).length + unreadFriendRequestIds.length;

  return <main className="notification-page">
    <div className="notification-shell">
      <header className="notification-page-heading">
        <div className="notification-heading-icon"><Bell size={25} /></div>
        <div className="notification-heading-copy"><p className="notification-eyebrow">TRUNG TÂM HOẠT ĐỘNG</p><h1>Thông báo</h1><p>Theo dõi tin mới, hoạt động bạn bè và lời mời kết bạn.</p></div>
        <div className="notification-unread-summary"><span className="notification-unread-dot" />{unreadActivityCount}<small>chưa đọc</small></div>
      </header>
      <div className="notification-layout">
        <nav className="notification-tabs" aria-label="Lọc thông báo">
          <p className="notification-nav-label">DANH MỤC</p>
          {tabs.map(({ id, label, icon: Icon }) => <button type="button" key={id} aria-current={tab === id ? "page" : undefined}
            onClick={() => setParams({ tab: id })}><Icon size={18} /><span>{label}</span>{id === "unread" && unreadActivityCount > 0 && <b>{unreadActivityCount}</b>}{id === "friends" && unreadFriendRequestIds.length > 0 && <b>{unreadFriendRequestIds.length}</b>}</button>)}
        </nav>
        <section className="notification-content">
          <div className="notification-content-heading"><h2>{tabs.find((item) => item.id === tab)?.label}</h2>
            {tab !== "settings" && <button type="button" className="notification-secondary" disabled={busy || !items.length}
              onClick={() => void markAll()}><CheckCheck size={16} /> Đọc tất cả hoạt động</button>}</div>
          {tab === "settings" ? <div className="notification-settings">
            <h3>Thông báo trình duyệt</h3><BrowserNotificationControl />
            <h3>Loại thông báo</h3>
            {([["messages", "Tin nhắn mới"], ["friendRequests", "Lời mời kết bạn"], ["friendActivity", "Hoạt động bạn bè"], ["sound", "Âm thanh"]] as const).map(([key, label]) =>
              <label key={key}><span>{label}</span><input type="checkbox" checked={preferences[key]} disabled={saving}
                onChange={() => void updatePreference(key)} /></label>)}
          </div> : <>
            {showRequests && tab === "friends" && <div className="notification-request-tabs">
              <button type="button" aria-pressed={requestTab === "received"} onClick={() => setRequestTab("received")}>Đã nhận ({receivedList.length})</button>
              <button type="button" aria-pressed={requestTab === "sent"} onClick={() => setRequestTab("sent")}>Đã gửi ({sentList.length})</button>
            </div>}
            {showRequests && (tab === "friends" ? requests : tab === "unread"
              ? receivedList.filter((request) => unreadFriendRequestIds.includes(request._id)) : receivedList).map((request) => {
              const person = tab === "friends" && requestTab === "sent" ? request.to : request.from;
              if (!person) return null;
              return <div className="notification-request" key={request._id}>
                <UserAvatar type="chat" name={person.displayName} avatarUrl={person.avatarUrl} />
                <div><strong>{person.displayName}</strong><small>{tab === "friends" && requestTab === "sent" ? "Đang chờ phản hồi" : "Đã gửi lời mời kết bạn"} · {notificationDate(request.createdAt)}</small></div>
                {!(tab === "friends" && requestTab === "sent") && <span>
                  <button type="button" disabled={friendBusy} onClick={() => void respond(request._id, true)}>Chấp nhận</button>
                  <button type="button" disabled={friendBusy} onClick={() => void respond(request._id, false)}>Từ chối</button>
                </span>}
              </div>;
            })}
            {showChats && unreadChats.map((conversation) => {
              const name = conversation.type === "group" ? conversation.group?.name : conversation.participants.find((person) => person._id !== user?._id)?.displayName;
              return <Link className="notification-chat" key={conversation._id} to={"/chat?conversation=" + encodeURIComponent(conversation._id)}>
                <span className="notification-item-icon"><MessageCircle size={19} /></span>
                <span><strong>{name ?? "Cuộc trò chuyện"}</strong><small>{conversation.lastMessage?.content || "Tin nhắn mới"}</small></span>
                <b>{conversation.unreadCounts[user!._id]} mới</b>
              </Link>;
            })}
            {loading ? <p className="notification-empty">Đang tải thông báo…</p> : failed ?
              <button className="notification-secondary" onClick={() => setAttempt(attempt + 1)}>Thử tải lại</button> :
              visibleItems.map((item) => <NotificationItem key={item._id} item={item} onOpen={() => void markOne(item)} />)}
            {!loading && !failed && !visibleItems.length && !(showChats && unreadChats.length) && !(showRequests && (tab === "friends" ? requests.length : tab === "unread" ? unreadFriendRequestIds.length : receivedList.length))
              && <p className="notification-empty">Chưa có thông báo phù hợp.</p>}
            {cursor && <button type="button" className="notification-load-more" disabled={busy} onClick={() => void more()}>Xem hoạt động cũ hơn</button>}
          </>}
        </section>
      </div>
    </div>
  </main>;
}
