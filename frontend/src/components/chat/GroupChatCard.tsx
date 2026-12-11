import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import type { Conversation } from "@/types/chat";
import ChatCard from "./ChatCard";
import UnreadCountBadge from "./UnreadCountBadge";
import GroupChatAvatar from "./GroupChatAvatar";
import { useSidebar } from "@/components/ui/sidebar";
import { toast } from "sonner";

const GroupChatCard = ({ convo }: { convo: Conversation }) => {
  const { user } = useAuthStore();
  const { activeConversationId, setActiveConversation, messages, fetchMessages, setConversationPinned } =
    useChatStore();
  const { isMobile, setOpenMobile } = useSidebar();

  if(!user) return null;

  const unreadCount = convo.unreadCounts?.[user._id] ?? 0;
  const name = convo.group?.name ?? "";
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
    if (!messages[id]) {
      await fetchMessages();
    }
  };

  return (
    <ChatCard
      convoId={convo._id}
      name={name}
      timestamp={convo.lastMessage?.createdAt
        ? new Date(convo.lastMessage.createdAt)
        : undefined}
      isActive={activeConversationId === convo._id}
      onSelect={handleSelectConversation}
      unreadCount={unreadCount} leftSection={
      <>
        {unreadCount > 0 && <><UnreadCountBadge unreadCount={unreadCount} /><span className="sr-only">{unreadCount} tin chưa đọc</span></>}
        <GroupChatAvatar
          participants={convo.participants}
          type="chat"
        />
      </>} 
      isPinned={convo.isPinned}
      onTogglePin={handleTogglePin}
      subtitle={
        <p className="text-sm truncate text-muted-foreground">
          {convo.participants.length} thành viên
        </p>
      }      
    />
  );
};

export default GroupChatCard;
