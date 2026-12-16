import { useChatStore } from "@/stores/useChatStore";
import { useAuthStore } from "@/stores/useAuthStore";
import ChatWelcomeScreen from "./ChatWelcomeScreen";
import MessageItem from "./MessageItem";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import { ArrowDown, Sparkles } from "lucide-react";
import { Button } from "../ui/button";
import { toast } from "sonner";

const ChatWindowBody = () => {
  const {
    activeConversationId,
    conversations,
    messages: allMessages,
    fetchMessages,
    jumpToMessageId,
    clearJumpToMessage,
    sendDirectMessage,
    sendGroupMessage,
  } = useChatStore();
  const currentUserId = useAuthStore((state) => state.user?._id);
  const [lastMessageStatus, setLastMessageStatus] = useState<"delivered" | "seen">("delivered");
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [sendingWave, setSendingWave] = useState(false);

  const messages = allMessages[activeConversationId!]?.items ?? [];
  const reversedMessages = [...messages].reverse();
  const hasMore = allMessages[activeConversationId!]?.hasMore ?? false;
  const selectedConvo = conversations.find((c) => c._id === activeConversationId);
  const key = `chat-scroll-${activeConversationId}`;

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const lastMessage = selectedConvo?.lastMessage;
    if (!lastMessage) return;
    const seenBy = selectedConvo?.seenBy ?? [];
    setLastMessageStatus(seenBy.length > 0 ? "seen" : "delivered");
  }, [selectedConvo]);

  useLayoutEffect(() => {
    setShowScrollBottom(false);
    if (jumpToMessageId || !messagesEndRef.current) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeConversationId]);

  const fetchMoreMessages = async () => {
    if (!activeConversationId) return;
    try {
      await fetchMessages(activeConversationId);
    } catch (error) {
      console.error("Lỗi xảy ra khi fetch thêm tin", error);
    }
  };

  const handleScrollSave = () => {
    const container = containerRef.current;
    if (!container || !activeConversationId) return;

    // Because flex-col-reverse puts bottom at scrollTop ~ 0 (negative on some browsers)
    setShowScrollBottom(Math.abs(container.scrollTop) > 260);

    sessionStorage.setItem(
      key,
      JSON.stringify({
        scrollTop: container.scrollTop,
        scrollHeight: container.scrollHeight,
      })
    );
  };

  const scrollToLatest = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    setShowScrollBottom(false);
  };

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || jumpToMessageId) return;

    const item = sessionStorage.getItem(key);
    if (item) {
      const { scrollTop } = JSON.parse(item);
      requestAnimationFrame(() => {
        container.scrollTop = scrollTop;
      });
    }
  }, [messages.length]);

  useLayoutEffect(() => {
    if (!jumpToMessageId || !containerRef.current) return;
    const target = Array.from(containerRef.current.querySelectorAll<HTMLElement>("[data-message-id]"))
      .find((element) => element.dataset.messageId === jumpToMessageId);
    if (!target) return;
    const frame = requestAnimationFrame(() => target.scrollIntoView({ behavior: "auto", block: "center" }));
    const timer = window.setTimeout(clearJumpToMessage, 1800);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [jumpToMessageId, messages.length, activeConversationId, clearJumpToMessage]);

  const sendQuickGreeting = async () => {
    if (!selectedConvo || sendingWave) return;
    setSendingWave(true);
    try {
      if (selectedConvo.type === "direct") {
        const other = selectedConvo.participants.find((p) => p._id !== currentUserId);
        if (other) await sendDirectMessage(other._id, "Xin chào! 👋");
      } else {
        await sendGroupMessage(selectedConvo._id, "Chào mọi người! 👋");
      }
    } catch {
      toast.error("Không gửi được lời chào. Hãy thử lại.");
    } finally {
      setSendingWave(false);
    }
  };

  if (!selectedConvo) {
    return <ChatWelcomeScreen />;
  }

  if (!messages?.length) {
    const targetName = selectedConvo.type === "direct"
      ? selectedConvo.participants.find((p) => p._id !== currentUserId)?.displayName ?? "bạn bè"
      : selectedConvo.group?.name ?? "nhóm";
    return (
      <div className="flex h-full items-center justify-center px-6 text-center">
        <div className="max-w-xs space-y-4 rounded-3xl border border-border/80 bg-card/90 p-6 shadow-soft">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-gradient-primary text-2xl text-white shadow-sm">
            👋
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-foreground">Bắt đầu trò chuyện với {targetName}</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Chưa có tin nhắn nào. Hãy gửi một lời chào hoặc bức ảnh đầu tiên nhé!
            </p>
          </div>
          <Button
            type="button"
            disabled={sendingWave}
            onClick={() => void sendQuickGreeting()}
            className="w-full rounded-xl bg-gradient-chat font-semibold text-white shadow-bubble hover:opacity-95"
          >
            <Sparkles className="size-4" />
            {sendingWave ? "Đang gửi…" : "Gửi lời chào 👋"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden px-3 py-4 sm:px-5">
      <div
        id="scrollableDiv"
        ref={containerRef}
        onScroll={handleScrollSave}
        className="beautiful-scrollbar flex min-h-0 flex-col-reverse overflow-x-hidden overflow-y-auto"
      >
        <div ref={messagesEndRef} />
        <InfiniteScroll
          dataLength={messages.length}
          next={fetchMoreMessages}
          hasMore={hasMore}
          scrollableTarget="scrollableDiv"
          loader={<p className="py-3 text-center text-xs text-muted-foreground">Đang tải tin nhắn…</p>}
          inverse={true}
          style={{
            display: "flex",
            flexDirection: "column-reverse",
            overflow: "visible",
          }}
        >
          {reversedMessages.map((message, index) => (
            <MessageItem
              key={message._id ?? index}
              message={message}
              index={index}
              messages={reversedMessages}
              selectedConvo={selectedConvo}
              lastMessageStatus={lastMessageStatus}
              highlighted={message._id === jumpToMessageId}
            />
          ))}
        </InfiniteScroll>
      </div>

      {showScrollBottom && (
        <Button
          type="button"
          size="sm"
          onClick={scrollToLatest}
          className="absolute bottom-4 right-5 z-10 h-9 rounded-full bg-card/95 px-3.5 text-xs font-semibold text-primary shadow-soft ring-1 ring-border backdrop-blur-xs hover:bg-accent"
        >
          <ArrowDown className="size-3.5" />
          Xuống mới nhất
        </Button>
      )}
    </div>
  );
};

export default ChatWindowBody;
