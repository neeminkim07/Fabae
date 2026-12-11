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
import { Bookmark, Flag } from "lucide-react";
import { libraryService } from "@/services/libraryService";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Textarea } from "../ui/textarea";

const MessageImageAttachment = ({ source }: { source: string }) => {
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
    return <div className="flex min-h-24 min-w-36 items-center justify-center rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
      {failed ? "Không thể tải ảnh" : "Đang tải ảnh…"}
    </div>;
  }
  return (
    <a href={imageUrl} target="_blank" rel="noreferrer">
      <img src={imageUrl} alt="Ảnh đính kèm" className="max-h-80 max-w-full rounded-lg object-contain" loading="lazy" />
    </a>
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

  const prev = index + 1 < messages.length ? messages[index + 1] : undefined;

  const isShowTime =
    index === 0 ||
    new Date(message.createdAt).getTime() -
      new Date(prev?.createdAt || 0).getTime() >
      300000; // 5 phút

  const isGroupBreak = isShowTime || message.senderId !== prev?.senderId;

  const participant = selectedConvo.participants.find(
    (p: Participant) => p._id.toString() === message.senderId.toString()
  );

  return (
    <>
      {/* time */}
      {isShowTime && (
        <span className="my-3 flex justify-center px-1 text-[11px] font-medium tabular-nums text-muted-foreground">
          {formatMessageTime(new Date(message.createdAt))}
        </span>
      )}

      <div
        data-message-id={message._id}
        className={cn(
          "message-bounce flex gap-2 rounded-xl transition-shadow",
          highlighted && "ring-2 ring-primary ring-offset-2 ring-offset-background",
          message.isOwn ? "justify-end" : "justify-start"
        )}
      >
        {/* avatar */}
        {!message.isOwn && (
          <div className="w-8">
            {isGroupBreak && (
              <UserAvatar
                type="chat"
                name={participant?.displayName ?? "Fabae"}
                avatarUrl={participant?.avatarUrl ?? undefined}
              />
            )}
          </div>
        )}

        {/* tin nhắn */}
        <div
          className={cn(
            "flex max-w-[min(82vw,24rem)] flex-col space-y-1.5 sm:max-w-md",
            message.isOwn ? "items-end" : "items-start"
          )}
        >
          <Card
            className={cn(
              "rounded-2xl border px-3.5 py-2.5 shadow-none sm:px-4",
              message.isOwn ? "chat-bubble-sent border-transparent" : "chat-bubble-received border-border"
            )}
          >
            {message.imgUrl && !imageExpired && <MessageImageAttachment source={message.imgUrl} />}
            {imageExpired && <p className="rounded-lg bg-muted/70 px-3 py-2 text-xs leading-relaxed text-muted-foreground">Ảnh đã hết hạn và được gỡ khỏi tin nhắn.</p>}
            {message.content && <p className="text-sm leading-relaxed break-words">{message.content}</p>}
            {message.imageExpiresAt && !imageExpired && (
              <p className="pt-1 text-[11px] text-muted-foreground">Ảnh hết hạn {new Date(message.imageExpiresAt).toLocaleString()}</p>
            )}
          </Card>

          {/* seen/ delivered */}
          {message.isOwn && message._id === selectedConvo.lastMessage?._id && (
            <Badge
              variant="outline"
              className={cn(
                "h-auto border-0 px-1.5 py-0.5 text-[11px] font-medium",
                lastMessageStatus === "seen"
                  ? "bg-primary/20 text-foreground"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {lastMessageStatus === "seen" ? "Đã xem" : "Đã gửi"}
            </Badge>
          )}
          <div className="flex items-center gap-1">
            {message.imgUrl && !imageExpired && (
              <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs text-muted-foreground" onClick={() => void saveImage()}>
                <Bookmark className="mr-1 size-3.5" /> Lưu ảnh
              </Button>
            )}
            {!message.isOwn && (
              <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs text-muted-foreground" onClick={() => setReportDialogOpen(true)}>
                <Flag className="mr-1 size-3.5" /> Báo cáo
              </Button>
            )}
          </div>
        </div>
      </div>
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
