import { useEffect, useState } from "react";
import { cn, formatMessageTime } from "@/lib/utils";
import type { Conversation, Message, Participant } from "@/types/chat";
import UserAvatar from "./UserAvatar";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { chatService } from "@/services/chatService";
import { reportService, type ReportReason } from "@/services/reportService";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { Bookmark, Check, Copy, Download, Flag, Maximize2 } from "lucide-react";
import { libraryService } from "@/services/libraryService";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Textarea } from "../ui/textarea";

const MessageImageAttachment = ({
  source,
  onOpenPreview,
}: {
  source: string;
  onOpenPreview: (url: string) => void;
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    chatService.fetchMessageImage(source)
      .then((image) => {
        objectUrl = URL.createObjectURL(image);
        if (active) setImageUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [source]);

  if (!imageUrl) {
    return (
      <div className="flex min-h-24 min-w-40 items-center justify-center rounded-xl border border-border/70 bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
        {failed ? "Không thể tải ảnh" : "Đang tải ảnh…"}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onOpenPreview(imageUrl)}
      aria-label="Phóng to ảnh đính kèm"
      className="group/img relative block overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <img src={imageUrl} alt="Ảnh đính kèm" className="max-h-80 max-w-full rounded-xl object-contain transition-transform duration-200 group-hover/img:scale-[1.015]" loading="lazy" />
      <span className="pointer-events-none absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity group-hover/img:opacity-100">
        <Maximize2 className="size-3.5" />
      </span>
    </button>
  );
};

interface MessageItemProps {
  message: Message;
  index: number;
  messages: Message[];
  selectedConvo: Conversation;
  lastMessageStatus: "delivered" | "seen";
  highlighted?: boolean;
}

const MessageItem = ({
  message,
  index,
  messages,
  selectedConvo,
  lastMessageStatus,
  highlighted = false,
}: MessageItemProps) => {
  const imageExpiryTime = message.imageExpiresAt ? Date.parse(message.imageExpiresAt) : null;
  const [clientImageExpired, setClientImageExpired] = useState(() => Boolean(
    message.imageExpiresAt && imageExpiryTime !== null && imageExpiryTime <= Date.now(),
  ));

  useEffect(() => {
    if (imageExpiryTime === null || !Number.isFinite(imageExpiryTime)) {
      setClientImageExpired(false);
      return;
    }
    const remaining = imageExpiryTime - Date.now();
    if (remaining <= 0) {
      setClientImageExpired(true);
      return;
    }
    setClientImageExpired(false);
    const timer = window.setTimeout(() => setClientImageExpired(true), Math.min(remaining, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [imageExpiryTime]);

  const imageExpired = Boolean(message.imageExpired || clientImageExpired);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSending, setReportSending] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const reportMessage = async () => {
    setReportSending(true);
    try {
      await reportService.createReport({ targetType: "message", targetId: message._id, reason: reportReason, details: reportDetails.trim() });
      toast.success("Đã gửi báo cáo để quản trị viên xem xét.");
      setReportDialogOpen(false);
      setReportDetails("");
    } catch (error) {
      console.error("Không gửi được báo cáo", error);
      toast.error("Không gửi được báo cáo. Hãy thử lại sau.");
    } finally {
      setReportSending(false);
    }
  };

  const saveImage = async () => {
    try {
      await libraryService.save("message", message._id);
      toast.success("Đã lưu ảnh vào thư viện của bạn.");
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      if (status === 409) toast.info("Ảnh này đã có trong thư viện.");
      else toast.error("Không lưu được ảnh. Có thể tin nhắn không còn ảnh khả dụng.");
    }
  };

  const copyText = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      toast.success("Đã sao chép tin nhắn.");
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Không sao chép được văn bản.");
    }
  };

  const downloadLightboxImage = () => {
    if (!lightboxUrl) return;
    const link = document.createElement("a");
    link.href = lightboxUrl;
    link.download = `fabae-${message._id}.png`;
    link.click();
  };

  // Remember `messages` is reversed (index 0 is newest at the bottom, index+1 is older above)
  const prevOlder = index + 1 < messages.length ? messages[index + 1] : undefined;
  const nextNewer = index - 1 >= 0 ? messages[index - 1] : undefined;

  const isShowTime =
    index === messages.length - 1 ||
    new Date(message.createdAt).getTime() -
      new Date(prevOlder?.createdAt || 0).getTime() >
      300000;

  const isFirstInSenderGroup = isShowTime || message.senderId !== prevOlder?.senderId;
  const isLastInSenderGroup =
    index === 0 ||
    message.senderId !== nextNewer?.senderId ||
    new Date(nextNewer?.createdAt || 0).getTime() - new Date(message.createdAt).getTime() > 300000;

  const participant = selectedConvo.participants.find(
    (p: Participant) => p._id.toString() === message.senderId.toString()
  );

  const imageOnly = Boolean(message.imgUrl && !imageExpired && !message.content);

  return (
    <>
      {isShowTime && (
        <div className="my-4 flex justify-center">
          <span className="rounded-full border border-border/80 bg-card/90 px-3 py-1 text-[11px] font-medium tabular-nums text-muted-foreground shadow-xs">
            {formatMessageTime(new Date(message.createdAt))}
          </span>
        </div>
      )}

      <div
        data-message-id={message._id}
        className={cn(
          "message-bounce group/msg flex items-end gap-2 rounded-xl transition-shadow",
          isFirstInSenderGroup ? "mt-2.5" : "mt-0.5",
          highlighted && "ring-2 ring-primary ring-offset-2 ring-offset-background",
          message.isOwn ? "justify-end" : "justify-start"
        )}
      >
        {/* avatar only on bottom-most message in a sender's group */}
        {!message.isOwn && (
          <div className="w-8 shrink-0">
            {isLastInSenderGroup && (
              <UserAvatar
                type="chat"
                name={participant?.displayName ?? "Fabae"}
                avatarUrl={participant?.avatarUrl ?? undefined}
              />
            )}
          </div>
        )}

        <div
          className={cn(
            "flex max-w-[min(82vw,24rem)] flex-col gap-1 sm:max-w-md",
            message.isOwn ? "items-end" : "items-start"
          )}
        >
          {!message.isOwn && selectedConvo.type === "group" && isFirstInSenderGroup && (
            <span className="px-1 text-[11px] font-medium text-muted-foreground">
              {participant?.displayName}
            </span>
          )}

          <div className={cn("flex items-center gap-1.5", message.isOwn ? "flex-row-reverse" : "flex-row")}>
            <Card
              className={cn(
                "rounded-2xl border shadow-none",
                imageOnly ? "overflow-hidden p-1" : "px-3.5 py-2 sm:px-4",
                message.isOwn
                  ? cn(
                      "chat-bubble-sent border-transparent",
                      !isFirstInSenderGroup && "rounded-tr-md",
                      !isLastInSenderGroup && "rounded-br-md",
                    )
                  : cn(
                      "chat-bubble-received border-border/80",
                      !isFirstInSenderGroup && "rounded-tl-md",
                      !isLastInSenderGroup && "rounded-bl-md",
                    )
              )}
            >
              {message.imgUrl && !imageExpired && (
                <MessageImageAttachment source={message.imgUrl} onOpenPreview={setLightboxUrl} />
              )}
              {imageExpired && (
                <p className="rounded-lg bg-muted/70 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                  Ảnh đã hết hạn và được gỡ khỏi tin nhắn.
                </p>
              )}
              {message.content && (
                <p className={cn("text-sm leading-relaxed break-words", message.imgUrl && !imageExpired && "mt-2")}>
                  {message.content}
                </p>
              )}
              {message.imageExpiresAt && !imageExpired && (
                <p className={cn("pt-1 text-[11px]", message.isOwn ? "text-white/80" : "text-muted-foreground")}>
                  Ảnh hết hạn {new Date(message.imageExpiresAt).toLocaleString()}
                </p>
              )}
            </Card>

            {/* Hover action toolbar */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-border/70 bg-card/95 p-0.5 opacity-0 shadow-xs transition-opacity group-hover/msg:opacity-100 group-focus-within/msg:opacity-100">
              {message.content && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-7 rounded-full text-muted-foreground hover:bg-accent hover:text-primary"
                  onClick={() => void copyText()}
                  aria-label="Sao chép tin nhắn"
                  title="Sao chép"
                >
                  {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                </Button>
              )}
              {message.imgUrl && !imageExpired && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-7 rounded-full text-muted-foreground hover:bg-accent hover:text-primary"
                  onClick={() => void saveImage()}
                  aria-label="Lưu ảnh vào thư viện"
                  title="Lưu ảnh vào thư viện"
                >
                  <Bookmark className="size-3.5" />
                </Button>
              )}
              {!message.isOwn && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-7 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setReportDialogOpen(true)}
                  aria-label="Báo cáo tin nhắn"
                  title="Báo cáo tin nhắn"
                >
                  <Flag className="size-3.5" />
                </Button>
              )}
            </div>
          </div>

          {message.isOwn && message._id === selectedConvo.lastMessage?._id && (
            <Badge
              variant="outline"
              className={cn(
                "h-auto border-0 px-2 py-0.5 text-[11px] font-medium",
                lastMessageStatus === "seen"
                  ? "bg-accent text-accent-foreground"
                  : "bg-card/85 text-muted-foreground"
              )}
            >
              {lastMessageStatus === "seen" ? "Đã xem" : "Đã gửi"}
            </Badge>
          )}
        </div>
      </div>

      {/* In-app image lightbox */}
      <Dialog open={Boolean(lightboxUrl)} onOpenChange={(open) => { if (!open) setLightboxUrl(null); }}>
        <DialogContent className="max-w-3xl overflow-hidden rounded-2xl p-4 sm:p-5">
          <DialogHeader>
            <DialogTitle className="text-base">
              Ảnh từ {message.isOwn ? "Bạn" : participant?.displayName ?? "Cuộc trò chuyện"}
            </DialogTitle>
            <DialogDescription>
              {new Date(message.createdAt).toLocaleString("vi-VN")}
              {message.imageExpiresAt && !imageExpired ? ` · Hết hạn ${new Date(message.imageExpiresAt).toLocaleString("vi-VN")}` : ""}
            </DialogDescription>
          </DialogHeader>
          {lightboxUrl && (
            <div className="flex max-h-[68vh] items-center justify-center overflow-hidden rounded-xl bg-black/90 p-2">
              <img src={lightboxUrl} alt="Ảnh phóng to" className="max-h-[64vh] w-auto max-w-full rounded-lg object-contain" />
            </div>
          )}
          <DialogFooter className="gap-2 sm:justify-between">
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={() => void saveImage()}>
                <Bookmark className="size-4 text-amber-500" />
                Lưu vào thư viện
              </Button>
              <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={downloadLightboxImage}>
                <Download className="size-4 text-primary" />
                Tải về máy
              </Button>
            </div>
            <Button type="button" variant="ghost" size="sm" className="rounded-xl" onClick={() => setLightboxUrl(null)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Report dialog */}
      <Dialog open={reportDialogOpen} onOpenChange={(open) => { if (!reportSending) setReportDialogOpen(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Báo cáo tin nhắn</DialogTitle>
            <DialogDescription>Chọn lý do để quản trị viên xem xét. Mô tả thêm là tùy chọn.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void reportMessage(); }}>
            <label className="grid gap-1.5 text-sm">
              Lý do
              <select className="h-9 rounded-md border bg-background px-3" value={reportReason} onChange={(event) => setReportReason(event.target.value as ReportReason)}>
                <option value="spam">Spam</option>
                <option value="harassment">Quấy rối</option>
                <option value="inappropriate">Nội dung không phù hợp</option>
                <option value="impersonation">Mạo danh</option>
                <option value="other">Khác</option>
              </select>
            </label>
            <Textarea maxLength={1000} value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} placeholder="Mô tả thêm (tối đa 1.000 ký tự)" />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={reportSending} onClick={() => setReportDialogOpen(false)}>Hủy</Button>
              <Button type="submit" disabled={reportSending}>{reportSending ? "Đang gửi…" : "Gửi báo cáo"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default MessageItem;
