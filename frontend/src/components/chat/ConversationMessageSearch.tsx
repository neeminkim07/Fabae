import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { chatService } from "@/services/chatService";
import { useChatStore } from "@/stores/useChatStore";
import type { Conversation, MessageSearchResult } from "@/types/chat";
import { toast } from "sonner";

export default function ConversationMessageSearch({ conversation, open: controlledOpen, onOpenChange, hideTrigger = false }: {
  conversation: Conversation; open?: boolean; onOpenChange?: (open: boolean) => void; hideTrigger?: boolean;
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const setOpen = (value: boolean) => { setLocalOpen(value); onOpenChange?.(value); };
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<MessageSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const fetchMessagesAround = useChatStore((state) => state.fetchMessagesAround);
  const query = search.trim();

  useEffect(() => {
    if (!open || query.length < 2) {
      setResults([]);
      setLoading(false);
      setError(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(false);
    const timer = window.setTimeout(() => {
      void chatService.searchConversationMessages(conversation._id, query)
        .then((messages) => { if (!cancelled) setResults(messages); })
        .catch(() => { if (!cancelled) { setResults([]); setError(true); } })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [conversation._id, open, query]);

  const openResult = async (message: MessageSearchResult) => {
    setOpen(false);
    try {
      await fetchMessagesAround(conversation._id, message._id);
    } catch {
      toast.error("Không mở được vị trí tin nhắn. Hãy thử lại.");
    }
  };

  return <>
    {!hideTrigger && <Button
      type="button"
      variant="ghost"
      size="icon"
      className="text-muted-foreground"
      aria-label="Tìm tin nhắn trong cuộc trò chuyện"
      title="Tìm trong cuộc trò chuyện"
      onClick={() => setOpen(true)}
    ><Search className="size-4" /></Button>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tìm trong cuộc trò chuyện</DialogTitle>
          <DialogDescription>Tìm nội dung tin nhắn trong lịch sử; hiển thị tối đa 30 kết quả mới nhất.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            autoFocus
            aria-label="Từ khóa tìm tin nhắn"
            placeholder="Nhập ít nhất 2 ký tự"
            maxLength={120}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <div className="max-h-[min(55dvh,420px)] min-h-24 overflow-y-auto">
          {query.length < 2
            ? <p className="py-8 text-center text-sm text-muted-foreground">Tin đã ẩn bởi quản trị viên không xuất hiện trong kết quả.</p>
            : loading
              ? <p role="status" className="py-8 text-center text-sm text-muted-foreground">Đang tìm trong lịch sử…</p>
              : error
                ? <p role="alert" className="py-8 text-center text-sm text-destructive">Không tìm được tin nhắn. Hãy thử lại.</p>
                : results.length === 0
                  ? <p className="py-8 text-center text-sm text-muted-foreground">Không tìm thấy tin nhắn phù hợp.</p>
                  : <div className="space-y-1">
                      {results.map((message) => <button
                        key={message._id}
                        type="button"
                        className="block w-full rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors hover:border-border hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={() => void openResult(message)}
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span className="truncate text-sm font-medium">{message.senderDisplayName}</span>
                          <time className="shrink-0 text-xs text-muted-foreground">{new Date(message.createdAt).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}</time>
                        </span>
                        <span className="mt-1 block line-clamp-3 break-words text-sm text-muted-foreground">{message.content || (message.imgUrl ? "📷 Hình ảnh" : "Tin nhắn")}</span>
                      </button>)}
                    </div>}
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
