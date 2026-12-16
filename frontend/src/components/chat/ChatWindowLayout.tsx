import { useChatStore } from "@/stores/useChatStore";
import ChatWelcomeScreen from "./ChatWelcomeScreen";
import { SidebarInset } from "../ui/sidebar";
import ChatWindowHeader from "./ChatWindowHeader";
import ChatWindowBody from "./ChatWindowBody";
import MessageInput from "./MessageInput";
import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { blockService } from "@/services/blockService";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/useAuthStore";

const ChatWindowLayout = ({ onReturnToHome }: { onReturnToHome?: () => void } = {}) => {
  const {
    activeConversationId,
    conversations,
    messageLoading: loading,
    markAsSeen,
    fetchConversations,
  } = useChatStore();
  const [unblocking, setUnblocking] = useState(false);
  const currentUserId = useAuthStore((state) => state.user?._id);

  const selectedConvo =
    conversations.find((c) => c._id === activeConversationId) ?? null;

  useEffect(() => {
    if (!selectedConvo || selectedConvo.isBlocked) {
      return;
    }

    const markSeen = async () => {
      try {
        await markAsSeen();
      } catch (error) {
        console.error("Lỗi khi markSeen", error);
      }
    };

    markSeen();
  }, [markAsSeen, selectedConvo]);

  const unblockConversation = async () => {
    if (!selectedConvo?.blockedByMe || selectedConvo.type !== "direct") return;
    const otherUser = selectedConvo.participants.find((participant) => participant._id !== currentUserId);
    if (!otherUser) return;
    setUnblocking(true);
    try {
      await blockService.unblock(otherUser._id);
      await fetchConversations();
      toast.success(`Đã bỏ chặn ${otherUser.displayName}`);
    } catch {
      toast.error("Không bỏ chặn được người dùng. Hãy thử lại.");
    } finally {
      setUnblocking(false);
    }
  };


  if (!selectedConvo) {
    return <ChatWelcomeScreen onReturnToHome={onReturnToHome} />;
  }

  return (
    <SidebarInset className="flex h-full flex-1 flex-col overflow-hidden rounded-2xl border border-border/90 bg-card shadow-soft">
      {/* Header */}
      <ChatWindowHeader chat={selectedConvo} onReturnToHome={onReturnToHome} />

      {/* Body */}
      {loading ? <div className="chat-canvas-wash flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-hidden p-5 sm:p-7" aria-label="Đang tải tin nhắn">
        <div className="h-14 w-2/5 max-w-72 animate-pulse rounded-2xl bg-muted/70" />
        <div className="h-24 w-3/5 max-w-md animate-pulse self-end rounded-2xl bg-muted/70" />
        <div className="h-14 w-1/3 max-w-64 animate-pulse rounded-2xl bg-muted/70" />
      </div> : <div className="chat-canvas-wash min-h-0 flex-1 overflow-y-auto">
        <ChatWindowBody />
      </div>}

      {/* Footer */}
      {!loading && (selectedConvo.isBlocked ? <div className="flex shrink-0 flex-col items-center gap-1.5 border-t border-border bg-card px-4 py-3 text-center">
        <p className="text-sm font-semibold text-foreground">
          {selectedConvo.blockedByMe ? `Bạn đã chặn tin nhắn từ ${selectedConvo.participants.find((participant) => participant._id !== currentUserId)?.displayName ?? "người này"}` : "Bạn không thể nhắn tin trong cuộc trò chuyện này"}
        </p>
        <p className="text-xs text-muted-foreground">Lịch sử trò chuyện vẫn được giữ lại. Hai bên không thể gửi tin nhắn khi đang chặn.</p>
        {selectedConvo.blockedByMe && <Button type="button" variant="outline" className="w-full rounded-xl" disabled={unblocking} onClick={() => void unblockConversation()}>
          {unblocking ? "Đang bỏ chặn…" : "Bỏ chặn"}
        </Button>}
      </div> : <MessageInput selectedConvo={selectedConvo} />)}
    </SidebarInset>
  );
};

export default ChatWindowLayout;
