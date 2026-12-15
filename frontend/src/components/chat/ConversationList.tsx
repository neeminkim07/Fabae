import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { Input } from "@/components/ui/input";
import ConversationSkeleton from "@/components/skeleton/ConversationSkeleton";
import DirectMessageCard from "./DirectMessageCard";
import GroupChatCard from "./GroupChatCard";

type Filter = "all" | "unread" | "direct" | "group" | "pinned";

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "unread", label: "Chưa đọc" },
  { id: "direct", label: "Cá nhân" },
  { id: "group", label: "Nhóm" },
  { id: "pinned", label: "Đã ghim" },
];

const normalize = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[đĐ]/g, "d")
  .toLocaleLowerCase("vi");

export default function ConversationList({ loading }: { loading: boolean }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const conversations = useChatStore((state) => state.conversations);
  const userId = useAuthStore((state) => state.user?._id);
  const query = normalize(search.trim());

  const unreadConvoCount = useMemo(
    () => conversations.filter((conversation) => (conversation.unreadCounts?.[userId ?? ""] ?? 0) > 0).length,
    [conversations, userId],
  );

  const visibleConversations = useMemo(() => conversations.filter((conversation) => {
    const unread = (conversation.unreadCounts?.[userId ?? ""] ?? 0) > 0;
    if (filter === "unread" && !unread) return false;
    if (filter === "direct" && conversation.type !== "direct") return false;
    if (filter === "group" && conversation.type !== "group") return false;
    if (filter === "pinned" && !conversation.isPinned) return false;
    if (!query) return true;

    const otherParticipants = conversation.participants
      .filter((participant) => participant._id !== userId)
      .map((participant) => participant.displayName);
    const searchable = normalize([
      conversation.group?.name ?? "",
      ...otherParticipants,
      conversation.lastMessage?.content ?? "",
    ].join(" "));
    return searchable.includes(query);
  }), [conversations, filter, query, userId]);

  const pinned = visibleConversations.filter((conversation) => conversation.isPinned);
  const recent = visibleConversations.filter((conversation) => !conversation.isPinned);
  const showSections = filter === "all" && !query && pinned.length > 0;

  return (
    <div className="space-y-2">
      <div className="space-y-2 px-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            aria-label="Tìm cuộc trò chuyện"
            placeholder="Tìm người, nhóm, tin gần đây"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-9 rounded-xl bg-background/80 pl-9 pr-9 text-sm"
          />
          {search && <button
            type="button"
            aria-label="Xóa nội dung tìm kiếm"
            className="absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setSearch("")}
          ><X className="size-4" aria-hidden="true" /></button>}
        </div>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Lọc cuộc trò chuyện">
          {filters.map(({ id, label }) => {
            const active = filter === id;
            const showUnreadBadge = id === "unread" && unreadConvoCount > 0;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "border-transparent bg-gradient-chat text-white shadow-xs" : "border-border/70 bg-background/70 text-muted-foreground hover:bg-accent/70 hover:text-foreground"}`}
                onClick={() => setFilter(id)}
              >
                <span>{label}</span>
                {showUnreadBadge && (
                  <span className={`inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-4 ${active ? "bg-white/25 text-white" : "bg-rose-500 text-white"}`}>
                    {unreadConvoCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? <div role="status" aria-label="Đang tải cuộc trò chuyện"><ConversationSkeleton /></div>
        : visibleConversations.length === 0
          ? <p className="px-3 py-5 text-center text-xs leading-relaxed text-muted-foreground">
              {search ? "Không tìm thấy cuộc trò chuyện phù hợp." : filter === "unread" ? "Bạn đã đọc hết tin nhắn mới." : filter === "pinned" ? "Ghim cuộc trò chuyện để tìm lại nhanh hơn." : filter === "group" ? "Chưa có nhóm chat. Tạo nhóm để trò chuyện cùng bạn bè." : filter === "direct" ? "Chưa có tin nhắn riêng. Thêm bạn bè để bắt đầu trò chuyện." : "Chưa có cuộc trò chuyện. Hãy kết nối với bạn bè để bắt đầu."}
            </p>
          : <div className="space-y-3">
              {showSections ? <>
                <section aria-label="Cuộc trò chuyện đã ghim" className="space-y-1">
                  <p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Đã ghim</p>
                  {pinned.map((conversation) => conversation.type === "group"
                    ? <GroupChatCard key={conversation._id} convo={conversation} />
                    : <DirectMessageCard key={conversation._id} convo={conversation} />)}
                </section>
                {recent.length > 0 && <section aria-label="Cuộc trò chuyện gần đây" className="space-y-1">
                  <p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Gần đây</p>
                  {recent.map((conversation) => conversation.type === "group"
                    ? <GroupChatCard key={conversation._id} convo={conversation} />
                    : <DirectMessageCard key={conversation._id} convo={conversation} />)}
                </section>}
              </> : <div className="space-y-1">
                {visibleConversations.map((conversation) => conversation.type === "group"
                  ? <GroupChatCard key={conversation._id} convo={conversation} />
                  : <DirectMessageCard key={conversation._id} convo={conversation} />)}
              </div>}
            </div>}
    </div>
  );
}
