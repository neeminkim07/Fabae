import { useState } from "react";
import { useChatStore } from "@/stores/useChatStore";
import type { Conversation, Participant } from "@/types/chat";
import { SidebarTrigger } from "../ui/sidebar";
import { useAuthStore } from "@/stores/useAuthStore";
import { Separator } from "../ui/separator";
import UserAvatar from "./UserAvatar";
import StatusBadge from "./StatusBadge";
import GroupChatAvatar from "./GroupChatAvatar";
import { useSocketStore } from "@/stores/useSocketStore";
import { Flag, Pin, ShieldBan } from "lucide-react";
import { Button } from "../ui/button";
import { reportService, type ReportReason } from "@/services/reportService";
import { toast } from "sonner";
import { blockService } from "@/services/blockService";
import { useFriendStore } from "@/stores/useFriendStore";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Textarea } from "../ui/textarea";
import ConversationMessageSearch from "./ConversationMessageSearch";
import ConversationInfoSheet from "./ConversationInfoSheet";
import ChatThemePicker from "./ChatThemePicker";

const ChatWindowHeader = ({ chat }: { chat?: Conversation }) => {
  const { conversations, activeConversationId, setConversationPinned } = useChatStore();
  const { user } = useAuthStore();
  const { onlineUsers } = useSocketStore();
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSending, setReportSending] = useState(false);
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [blocking, setBlocking] = useState(false);

  let otherUser: Participant | null | undefined;

  chat = chat ?? conversations.find((c) => c._id === activeConversationId);

  if (!chat) {
    return (
      <header className="sticky top-0 z-10 flex w-full items-center gap-2 border-b border-border bg-card px-4 py-3 md:hidden">
        <SidebarTrigger className="-ml-1 text-foreground" />
      </header>
    );
  }

  if (chat.type === "direct") {
    const otherUsers = chat.participants.filter((p) => p._id !== user?._id);
    otherUser = otherUsers.length > 0 ? otherUsers[0] : null;

    if (!user || !otherUser) return;
  }

  const reportUser = async () => {
    if (!otherUser) return;
    setReportSending(true);
    try {
      await reportService.createReport({ targetType: "user", targetId: otherUser._id, reason: reportReason, details: reportDetails.trim() });
      toast.success("Đã gửi báo cáo để quản trị viên xem xét.");
      setReportDialogOpen(false);
      setReportDetails("");
    } catch (error) {
      console.error("Không gửi được báo cáo người dùng", error);
      toast.error("Không gửi được báo cáo. Hãy thử lại sau.");
    } finally {
      setReportSending(false);
    }
  };

  const blockChatUser = async () => {
    if (!otherUser) return;
    setBlocking(true);
    try {
      await blockService.block(otherUser._id);
      const state = useChatStore.getState();
      useChatStore.setState({
        conversations: state.conversations.filter((item) => item._id !== chat?._id),
        activeConversationId: state.activeConversationId === chat?._id ? null : state.activeConversationId,
        messages: Object.fromEntries(Object.entries(state.messages).filter(([id]) => id !== chat?._id)),
      });
      useFriendStore.setState((friendState) => ({
        friends: friendState.friends.filter((friend) => friend._id !== otherUser._id),
      }));
      toast.success(`Đã chặn ${otherUser.displayName}`);
      setBlockDialogOpen(false);
    } catch {
      toast.error("Không chặn được người dùng. Hãy thử lại.");
    } finally {
      setBlocking(false);
    }
  };

  return (
    <>
    <header className="sticky top-0 z-10 flex items-center border-b border-border bg-card px-3 py-2 sm:px-4">
      <div className="flex w-full items-center gap-2">
        <SidebarTrigger className="-ml-1 text-foreground" />
        <Separator
          orientation="vertical"
          className="mr-2 data-[orientation=vertical]:h-4"
        />

        <div className="flex w-full min-w-0 items-center gap-3 py-1">
          {/* avatar */}
          <div className="relative">
            {chat.type === "direct" ? (
              <>
                <UserAvatar
                  type={"sidebar"}
                  name={otherUser?.displayName || "Fabae"}
                  avatarUrl={otherUser?.avatarUrl || undefined}
                />
                <StatusBadge
                  status={
                    onlineUsers.includes(otherUser?._id ?? "") ? "online" : "offline"
                  }
                />

              </>
            ) : (
              <GroupChatAvatar
                participants={chat.participants}
                type="sidebar"
              />
            )}
          </div>

          {/* name */}
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-foreground sm:text-base">
              {chat.type === "direct" ? otherUser?.displayName : chat.group?.name}
            </h2>
            {chat.type === "direct" && (
              <p className={`text-xs font-medium ${onlineUsers.includes(otherUser?._id ?? "") ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
                {onlineUsers.includes(otherUser?._id ?? "") ? "Đang hoạt động" : "Ngoại tuyến"}
              </p>
            )}
            {chat.type === "group" && (
              <p className="text-xs text-muted-foreground">{chat.participants.length} thành viên</p>
            )}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`rounded-lg ${chat.isPinned ? "bg-accent text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}
              onClick={() => {
                void setConversationPinned(chat._id, !chat.isPinned)
                  .then(() => toast.success(chat.isPinned ? "Đã bỏ ghim cuộc trò chuyện" : "Đã ghim cuộc trò chuyện"))
                  .catch(() => toast.error("Không thể cập nhật ghim. Hãy thử lại."));
              }}
              aria-label={chat.isPinned ? "Bỏ ghim cuộc trò chuyện" : "Ghim cuộc trò chuyện"}
              title={chat.isPinned ? "Bỏ ghim cuộc trò chuyện" : "Ghim cuộc trò chuyện"}
            >
              <Pin className={`size-4 ${chat.isPinned ? "fill-current" : ""}`} />
            </Button>
            <ChatThemePicker compact />
            <ConversationMessageSearch conversation={chat} />
            <ConversationInfoSheet conversation={chat} />
            {chat.type === "direct" && <>
              <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-4" />
              <Button type="button" variant="ghost" size="icon" className="rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => setReportDialogOpen(true)} aria-label="Báo cáo người dùng" title="Báo cáo người dùng">
                <Flag className="size-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="rounded-lg text-destructive/80 hover:bg-destructive/10 hover:text-destructive" onClick={() => setBlockDialogOpen(true)} aria-label="Chặn người dùng" title="Chặn người dùng">
                <ShieldBan className="size-4" />
              </Button>
            </>}
          </div>
        </div>
      </div>
    </header>
    <Dialog open={reportDialogOpen} onOpenChange={(open) => { if (!reportSending) setReportDialogOpen(open); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Báo cáo {otherUser?.displayName ?? "người dùng"}</DialogTitle>
          <DialogDescription>Chọn lý do để quản trị viên xem xét. Mô tả thêm là tùy chọn.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void reportUser(); }}>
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
    <Dialog open={blockDialogOpen} onOpenChange={(open) => { if (!blocking) setBlockDialogOpen(open); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Chặn {otherUser?.displayName ?? "người dùng"}?</DialogTitle>
          <DialogDescription>Hai bên sẽ bị xóa khỏi danh sách bạn bè và không thể nhắn tin riêng cho nhau. Bạn có thể bỏ chặn trong phần quyền riêng tư.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={blocking} onClick={() => setBlockDialogOpen(false)}>Hủy</Button>
          <Button type="button" variant="destructive" disabled={blocking} onClick={() => void blockChatUser()}>
            {blocking ? "Đang chặn…" : "Chặn người dùng"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
};

export default ChatWindowHeader;
