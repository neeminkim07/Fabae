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
  const lastMessage = convo.lastMessage?.content ?? "";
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
      <>
        <span className={cn("shrink-0 text-xs", isOnline ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")}>
          {isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
        </span>
        <p className={cn("min-w-0 truncate text-sm", unreadCount > 0 ? "font-medium text-foreground" : "text-muted-foreground")}>
          {lastMessage}
        </p>
      </>
    }
  />;
};

export default DirectMessageCard;
