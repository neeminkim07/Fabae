import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Info, Pin, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { chatService } from "@/services/chatService";
import { useChatStore } from "@/stores/useChatStore";
import { useSocketStore } from "@/stores/useSocketStore";
import { useAuthStore } from "@/stores/useAuthStore";
import type { Conversation, ConversationMediaImage } from "@/types/chat";
import UserAvatar from "./UserAvatar";
import GroupChatAvatar from "./GroupChatAvatar";
import { toast } from "sonner";

function SharedPhoto({ image, onOpen }: { image: ConversationMediaImage; onOpen: () => void }) {
  const containerRef = useRef<HTMLButtonElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let active = true;
    let loadedUrl: string | null = null;
    const load = async () => {
      try {
        const blob = await chatService.fetchMessageImage(image.imgUrl ?? "");
        loadedUrl = URL.createObjectURL(blob);
        if (active) setImageUrl(loadedUrl);
        else URL.revokeObjectURL(loadedUrl);
      } catch {
        if (active) setFailed(true);
      }
    };

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void load();
        }
      }, { rootMargin: "160px" });
      observer.observe(container);
      return () => {
        active = false;
        observer.disconnect();
        if (loadedUrl) URL.revokeObjectURL(loadedUrl);
      };
    }
    void load();
    return () => {
      active = false;
      if (loadedUrl) URL.revokeObjectURL(loadedUrl);
    };
  }, [image.imgUrl]);

  return <button
    ref={containerRef}
    type="button"
    aria-label={`Mở ảnh do ${image.senderDisplayName} gửi`}
    className="group overflow-hidden rounded-xl border border-border bg-card text-left transition-all hover:border-primary/40 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    onClick={onOpen}
  >
    <span className="relative flex aspect-square items-center justify-center overflow-hidden bg-muted/60">
      {imageUrl
        ? <img src={imageUrl} alt="Ảnh đã chia sẻ trong cuộc trò chuyện" loading="lazy" className="size-full object-cover transition-transform group-hover:scale-[1.04]" />
        : <ImageIcon className="size-6 text-muted-foreground" aria-hidden="true" />}
      {failed && <span className="absolute inset-x-1 bottom-1 rounded bg-background/90 px-1 py-0.5 text-center text-[10px] text-muted-foreground">Không tải được ảnh</span>}
    </span>
    <span className="block truncate px-2 pt-1.5 text-[11px] font-medium">{image.senderDisplayName}</span>
    <time className="block px-2 pb-2 text-[10px] text-muted-foreground">{new Date(image.createdAt).toLocaleDateString("vi-VN")}</time>
  </button>;
}

export default function ConversationInfoSheet({ conversation, open: controlledOpen, onOpenChange, hideTrigger = false }: {
  conversation: Conversation; open?: boolean; onOpenChange?: (open: boolean) => void; hideTrigger?: boolean;
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const setOpen = (value: boolean) => { setLocalOpen(value); onOpenChange?.(value); };
  const [images, setImages] = useState<ConversationMediaImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const userId = useAuthStore((state) => state.user?._id);
  const onlineUsers = useSocketStore((state) => state.onlineUsers);
  const { fetchMessagesAround, setConversationPinned } = useChatStore();
  const otherParticipants = conversation.participants.filter((participant) => participant._id !== userId);
  const displayName = conversation.type === "group" ? conversation.group?.name : otherParticipants[0]?.displayName;
  const otherOnline = conversation.type === "direct" && otherParticipants[0] ? onlineUsers.includes(otherParticipants[0]._id) : false;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    void chatService.fetchConversationMedia(conversation._id)
      .then((items) => { if (!cancelled) setImages(items); })
      .catch(() => { if (!cancelled) { setImages([]); setFailed(true); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [conversation._id, open]);

  const jumpToImage = async (image: ConversationMediaImage) => {
    setOpen(false);
    try {
      await fetchMessagesAround(conversation._id, image._id);
    } catch {
      toast.error("Không mở được tin nhắn chứa ảnh này.");
    }
  };

  const togglePin = async () => {
    try {
      await setConversationPinned(conversation._id, !conversation.isPinned);
      toast.success(conversation.isPinned ? "Đã bỏ ghim cuộc trò chuyện" : "Đã ghim cuộc trò chuyện");
    } catch {
      toast.error("Không thể cập nhật ghim. Hãy thử lại.");
    }
  };

  return <Sheet open={open} onOpenChange={setOpen}>
    {!hideTrigger && <SheetTrigger
      render={<Button type="button" variant="ghost" size="icon" className="rounded-lg text-muted-foreground hover:bg-accent hover:text-primary" aria-label="Thông tin cuộc trò chuyện" title="Thông tin cuộc trò chuyện"><Info className="size-4" /></Button>}
    />}
    <SheetContent className="beautiful-scrollbar w-[min(100vw,27rem)] overflow-y-auto p-0">
      <SheetHeader className="border-b border-border bg-muted/25 px-5 py-5 pr-14">
        <SheetTitle>Thông tin cuộc trò chuyện</SheetTitle>
        <SheetDescription>{displayName}</SheetDescription>
      </SheetHeader>
      <div className="space-y-5 p-5">
        {/* Hero profile card */}
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-5 text-center shadow-xs">
          {conversation.type === "direct" ? (
            <UserAvatar
              type="profile"
              name={displayName || "Fabae"}
              avatarUrl={otherParticipants[0]?.avatarUrl ?? undefined}
              className="size-18 ring-4 ring-primary/15"
            />
          ) : (
            <GroupChatAvatar participants={conversation.participants} type="sidebar" />
          )}
          <div>
            <h3 className="text-base font-bold text-foreground">{displayName}</h3>
            <p className={`mt-0.5 text-xs font-medium ${otherOnline ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
              {conversation.type === "group"
                ? `${conversation.participants.length} thành viên`
                : otherOnline ? "Đang hoạt động" : "Ngoại tuyến"}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 pt-1">
            <Button
              type="button"
              variant={conversation.isPinned ? "default" : "outline"}
              size="sm"
              className="w-full justify-start gap-2 rounded-xl"
              onClick={() => void togglePin()}
            >
              <Pin className={`size-4 ${conversation.isPinned ? "fill-current" : "text-amber-500"}`} />
              {conversation.isPinned ? "Bỏ ghim cuộc trò chuyện" : "Ghim lên đầu danh sách"}
            </Button>
          </div>
        </div>

        <section aria-labelledby="conversation-members-heading" className="space-y-3">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-primary" aria-hidden="true" />
            <h3 id="conversation-members-heading" className="text-sm font-semibold">
              {conversation.type === "group" ? `Thành viên · ${conversation.participants.length}` : "Người tham gia"}
            </h3>
          </div>
          <div className="space-y-1.5">
            {conversation.participants.map((participant) => {
              const online = onlineUsers.includes(participant._id);
              return <div key={participant._id} className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-muted/40">
                <UserAvatar type="sidebar" name={participant.displayName} avatarUrl={participant.avatarUrl ?? undefined} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{participant.displayName}{participant._id === userId ? " · Bạn" : ""}</p>
                  <p className={`text-xs ${online ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>{online ? "Đang hoạt động" : "Ngoại tuyến"}</p>
                </div>
                <span aria-label={online ? "Đang hoạt động" : "Ngoại tuyến"} className={`size-2.5 rounded-full ${online ? "bg-online" : "bg-muted-foreground/40"}`} />
              </div>;
            })}
          </div>
        </section>

        <Separator />

        <section aria-labelledby="conversation-photos-heading" className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 id="conversation-photos-heading" className="text-sm font-semibold">Ảnh đã chia sẻ</h3>
            <span className="text-xs text-muted-foreground">Gần nhất · tối đa 18 ảnh</span>
          </div>
          {loading
            ? <p role="status" className="py-6 text-center text-sm text-muted-foreground">Đang tải ảnh…</p>
            : failed
              ? <p role="alert" className="py-6 text-center text-sm text-muted-foreground">Không tải được danh sách ảnh.</p>
              : images.length === 0
                ? <p className="rounded-xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">Chưa có ảnh còn khả dụng trong cuộc trò chuyện.</p>
                : <div className="grid grid-cols-3 gap-2">{images.map((image) => <SharedPhoto key={image._id} image={image} onOpen={() => void jumpToImage(image)} />)}</div>}
        </section>
      </div>
    </SheetContent>
  </Sheet>;
}
