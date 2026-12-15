import type { Conversation } from "@/types/chat";
import ChatCard from "./ChatCard";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { cn } from "@/lib/utils";
import UserAvatar from "./UserAvatar";
import StatusBadge from "./StatusBadge";
import UnreadCountBadge from "./UnreadCountBadge";
import { useSocketStore } from "@/stores/useSocketStore";
import { useSidebar } from "@/components/ui/sidebar";
import { toast } from "sonner";

const DirectMessageCard = ({ convo }: { convo: Conversation }) => {
  const { user } = useAuthStore();
  const { activeConversationId, setActiveConversation, messages, fetchMessages, setConversationPinned } =
    useChatStore();
  const { onlineUsers } = useSocketStore();
  const { isMobile, setOpenMobile } = useSidebar();

  if (!user || !convo.participants.some((participant) => participant._id === user._id)) return null;

  const otherUser = convo.participants.find((p) => p._id !== user._id);
  if(!otherUser) return null;

  const unreadCount = convo.unreadCounts?.[user._id] ?? 0;
  const rawLastMessage = convo.lastMessage?.content ?? "";
  const lastMessage = rawLastMessage || (convo.lastMessage ? "📷 Đã gửi một ảnh" : "Chưa có tin nhắn");
  const isOnline = onlineUsers.includes(otherUser._id);
  const handleTogglePin = async () => {
    try {
      await setConversationPinned(convo._id, !convo.isPinned);
      toast.success(convo.isPinned ? "Đã bỏ ghim cuộc trò chuyện" : "Đã ghim cuộc trò chuyện");
    } catch {
      toast.error("Không thể cập nhật ghim. Hãy thử lại.");
    }
  };

  const handleSelectConversation = async (id: string) => {
    setActiveConversation(id);
    if (isMobile) setOpenMobile(false);
    if (!messages?.[id]) { // Thêm dấu hỏi chấm ở đây để an toàn
      await fetchMessages();
    }
  };

  return <ChatCard 
    convoId={convo._id}
    name={otherUser.displayName ?? ""}
    timestamp={
      convo.lastMessage?.createdAt ? new Date(convo.lastMessage.createdAt) : undefined
    }
    isActive={activeConversationId === convo._id}
    onSelect={handleSelectConversation}
    unreadCount={unreadCount}
    isPinned={convo.isPinned}
    onTogglePin={handleTogglePin}
    leftSection={
      <>
        <UserAvatar
          type="sidebar"
          name={otherUser.displayName ?? ""}
          avatarUrl={otherUser.avatarUrl ?? undefined}
        />
        <StatusBadge
                  status={
                    isOnline ? "online" : "offline"
                  }
                />
        <span className="sr-only">{isOnline ? "Đang hoạt động" : "Ngoại tuyến"}</span>

        {unreadCount > 0 && <><UnreadCountBadge unreadCount={unreadCount} /><span className="sr-only">{unreadCount} tin chưa đọc</span></>}
      </>
    }
    subtitle={
      <p className={cn("min-w-0 truncate text-xs", unreadCount > 0 ? "font-semibold text-foreground" : "text-muted-foreground")}>
        {lastMessage}
      </p>
    }
  />;
};

export default DirectMessageCard;
