import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Pin, Search, X } from "lucide-react";
import { toast } from "sonner";
import UserAvatar from "@/components/chat/UserAvatar";
import AddFriendModal from "@/components/chat/AddFriendModal";
import NewGroupChatModal from "@/components/chat/NewGroupChatModal";
import GroupChatAvatar from "@/components/chat/GroupChatAvatar";
import HomeStoryWorkspace from "@/components/home/HomeStoryWorkspace";
import ChatWindowLayout from "@/components/chat/ChatWindowLayout";
import { SidebarProvider } from "@/components/ui/sidebar";
import { useAuthStore } from "@/stores/useAuthStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { useChatStore } from "@/stores/useChatStore";
import { chatService } from "@/services/chatService";
import type { Conversation, Participant } from "@/types/chat";
import type { Friend } from "@/types/user";
import { useAppHeader } from "@/components/AppHeader";
import "./home-dashboard.css";

function formatMessageAge(date: string) {
  const timestamp = Date.parse(date);
  if (!Number.isFinite(timestamp)) return "";
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return "vừa xong";
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days} ngày` : new Date(timestamp).toLocaleDateString("vi-VN");
}

type HomeChatRow =
  | { kind: "direct"; key: string; person: Friend | Participant; conversation?: Conversation; activity: number }
  | { kind: "group"; key: string; conversation: Conversation; activity: number };

export default function HomeDashboardPage() {
  const { user } = useAuthStore();
  const { friends, getFriends } = useFriendStore();
  const { conversations, fetchConversations, setActiveConversation, fetchMessages, addConvo, activeConversationId, convoLoading } = useChatStore();
  const { audience, selected } = useAppHeader();
  const [openingFriend, setOpeningFriend] = useState<string | null>(null);
  const [friendsLoading, setFriendsLoading] = useState(true);
  const [chatFilter, setChatFilter] = useState<"all" | "unread" | "groups">("all");
  const [chatSearch, setChatSearch] = useState("");
  const chatSearchInputRef = useRef<HTMLInputElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedConversationId = searchParams.get("conversation");

  const visibleChats = useMemo(() => {
    const directChats: Extract<HomeChatRow, { kind: "direct" }>[] = conversations.flatMap((conversation) => {
      if (conversation.type !== "direct" || !conversation.participants.some((person) => person._id === user?._id)) return [];
      const person = conversation.participants.find((participant) => participant._id !== user?._id);
      if (!person) return [];
      return [{ kind: "direct" as const, key: conversation._id, person, conversation,
        activity: Date.parse(conversation.lastMessage?.createdAt ?? conversation.lastMessageAt ?? conversation.updatedAt ?? "") || 0 }];
    });
    const existingDirectIds = new Set(directChats.map((chat) => chat.person._id));
    const emptyFriendChats: Extract<HomeChatRow, { kind: "direct" }>[] = friends.filter((friend) => !existingDirectIds.has(friend._id)).map((person) => ({
      kind: "direct" as const, key: `friend-${person._id}`, person, conversation: undefined, activity: 0,
    }));
    const groupChats: HomeChatRow[] = conversations.filter((conversation) => conversation.type === "group").map((conversation) => ({
      kind: "group" as const, key: conversation._id, conversation,
      activity: Date.parse(conversation.lastMessage?.createdAt ?? conversation.lastMessageAt ?? conversation.updatedAt ?? "") || 0,
    }));
    const query = chatSearch.trim().toLocaleLowerCase("vi");

    return [...directChats, ...emptyFriendChats, ...groupChats]
      .filter((chat) => {
        if (chatFilter === "groups" && chat.kind !== "group") return false;
        if (chatFilter === "unread" && (chat.conversation?.unreadCounts?.[user?._id ?? ""] ?? 0) <= 0) return false;
        if (!query) return true;
        const searchable = chat.kind === "group"
          ? `${chat.conversation.group?.name ?? ""} ${chat.conversation.lastMessage?.content ?? ""} ${chat.conversation.lastMessage?.sender?.displayName ?? ""}`
          : `${chat.person.displayName} ${"username" in chat.person ? chat.person.username : ""} ${chat.conversation?.lastMessage?.content ?? ""}`;
        return searchable.toLocaleLowerCase("vi").includes(query);
      })
      .sort((left, right) => {
        const leftPinned = Boolean(left.conversation?.isPinned);
        const rightPinned = Boolean(right.conversation?.isPinned);
        if (leftPinned !== rightPinned) return Number(rightPinned) - Number(leftPinned);
        return right.activity - left.activity;
      });
  }, [friends, conversations, chatFilter, chatSearch, user?._id]);

  useEffect(() => {
    let active = true;
    void getFriends().finally(() => { if (active) setFriendsLoading(false); });
    return () => { active = false; };
  }, [getFriends, user?._id]);

  useEffect(() => {
    if (user?._id) void fetchConversations();
  }, [fetchConversations, user?._id]);

  useEffect(() => {
    if (!requestedConversationId || !conversations.some((conversation) => conversation._id === requestedConversationId)) return;
    setActiveConversation(requestedConversationId);
    void fetchMessages(requestedConversationId);
    setSearchParams({}, { replace: true });
  }, [requestedConversationId, conversations, fetchMessages, setActiveConversation, setSearchParams]);

  if (!user) return null;

  const openChat = async (friendId: string) => {
    if (openingFriend) return;
    setOpeningFriend(friendId);
    try {
      const conversation = await chatService.createConversation("direct", "", [friendId]);
      addConvo(conversation);
      setActiveConversation(conversation._id);
      void fetchMessages(conversation._id);
    } catch {
      toast.error("Không mở được cuộc trò chuyện này.");
    } finally {
      setOpeningFriend(null);
    }
  };
  return (
    <main className="home-dashboard home-dashboard-content">
      <div className={`home-grid${activeConversationId ? " has-chat" : ""}`}>
        <section className="home-panel home-friends">
          <div className="home-chat-filters">
            <label className="home-chat-search"><input ref={chatSearchInputRef} aria-label="Tìm bạn bè hoặc tin nhắn" placeholder="Tìm bạn bè hoặc tin nhắn" value={chatSearch} onChange={(event) => setChatSearch(event.target.value)} />
              {chatSearch && <button type="button" aria-label="Xóa tìm kiếm" onClick={() => setChatSearch("")}><X size={15} /></button>}
              <button className="home-chat-search-submit" type="button" aria-label="Tìm kiếm" onClick={() => chatSearchInputRef.current?.focus()}><Search size={22} /></button>
            </label>
            <div className="home-chat-filter-row">
              <div className="home-chat-filter-tabs" role="group" aria-label="Lọc cuộc trò chuyện">
              {([{ id: "all", label: "Tất cả" }, { id: "unread", label: "Chưa đọc" }, { id: "groups", label: "Nhóm" }] as const).map((item) =>
                  <button key={item.id} type="button" aria-pressed={chatFilter === item.id} onClick={() => setChatFilter(item.id)}>{item.label}</button>)}
              </div>
              <AddFriendModal className="home-add-friend-button" />
              <NewGroupChatModal className="home-add-group-button" />
            </div>
          </div>
          {(convoLoading || friendsLoading) && visibleChats.length === 0
            ? <p className="home-empty">Đang tải cuộc trò chuyện…</p>
            : <div className="home-friend-list">
              {visibleChats.map((chat) => {
                if (chat.kind === "group") {
                  const conversation = chat.conversation;
                  const unreadCount = conversation.unreadCounts?.[user._id] ?? 0;
                  const last = conversation.lastMessage;
                  const preview = last
                    ? `${last.sender?.displayName ? `${last.sender.displayName}: ` : ""}${last.content?.trim() || "Đã gửi một ảnh"} · ${formatMessageAge(last.createdAt)}`
                    : `${conversation.participants.length} thành viên`;
                  return <button key={chat.key} className={`home-friend${activeConversationId === conversation._id ? " is-active" : ""}`} onClick={() => {
                    setActiveConversation(conversation._id);
                    void fetchMessages(conversation._id);
                  }}>
                    <GroupChatAvatar participants={conversation.participants} type="sidebar" />
                    <span className="home-friend-info"><strong>{conversation.group?.name ?? "Nhóm chat"}</strong><small title={preview}>{preview}</small></span>
                    {conversation.isPinned && <Pin className="home-chat-pinned-icon" size={16} aria-label="Đã ghim" />}
                    {unreadCount > 0 && <span className="home-unread-count">{unreadCount}</span>}
                  </button>;
                }
                const conversation = chat.conversation;
                const unreadCount = conversation?.unreadCounts?.[user._id] ?? 0;
                const last = conversation?.lastMessage;
                const sender = last?.sender._id === user._id ? "Bạn" : chat.person.displayName;
                const isBlocked = "isBlocked" in chat.person && chat.person.isBlocked;
                const preview = isBlocked || conversation?.isBlocked ? "Tạm thời không thể nhắn tin riêng" : last ? `${sender}: ${last.content?.trim() || "Đã gửi một ảnh"} · ${formatMessageAge(last.createdAt)}` : "Chưa có tin nhắn";
                return <button key={chat.key} className={`home-friend${activeConversationId === conversation?._id ? " is-active" : ""}`} disabled={Boolean(openingFriend) || Boolean(isBlocked && !conversation)}
                  onClick={() => {
                    if (conversation) {
                      setActiveConversation(conversation._id);
                      void fetchMessages(conversation._id);
                    } else void openChat(chat.person._id);
                  }}>
                  <UserAvatar type="sidebar" name={chat.person.displayName} avatarUrl={chat.person.avatarUrl ?? undefined} />
                  <span className="home-friend-info"><strong>{chat.person.displayName}</strong><small title={preview}>{preview}</small></span>
                  {conversation?.isPinned && <Pin className="home-chat-pinned-icon" size={16} aria-label="Đã ghim" />}
                  {unreadCount > 0 && <span className="home-unread-count">{unreadCount}</span>}
                </button>;
              })}
              {!visibleChats.length && <p className="home-empty">
                {chatFilter === "groups" ? (chatSearch ? "Không tìm thấy nhóm phù hợp." : "Chưa có nhóm chat. Tạo nhóm mới để bắt đầu.")
                  : chatFilter === "unread" ? "Không có tin nhắn chưa đọc."
                    : chatSearch ? "Không tìm thấy cuộc trò chuyện phù hợp." : "Chưa có cuộc trò chuyện."}
              </p>}
            </div>
          }
        </section>
        {activeConversationId ? <section className="home-panel home-chat-panel">
          <SidebarProvider className="home-chat-provider"><ChatWindowLayout onReturnToHome={() => setActiveConversation(null)} /></SidebarProvider>
        </section> : <HomeStoryWorkspace audience={audience} recipientIds={selected} />}
      </div>
    </main>
  );
}
