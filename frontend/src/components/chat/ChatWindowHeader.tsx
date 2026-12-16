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
import { ArrowLeft, Flag, Info, Pin, Search, ShieldBan, type LucideIcon } from "lucide-react";
import { Button } from "../ui/button";
import { reportService, type ReportReason } from "@/services/reportService";
import { toast } from "sonner";
import { blockService } from "@/services/blockService";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Textarea } from "../ui/textarea";
import ConversationMessageSearch from "./ConversationMessageSearch";
import ConversationInfoSheet from "./ConversationInfoSheet";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { useFriendStore } from "@/stores/useFriendStore";

function ConversationAction({ icon: Icon, label, description, danger = false, onClick }: {
  icon: LucideIcon; label: string; description: string; danger?: boolean; onClick: () => void;
}) {
  return <button type="button" onClick={onClick}
    className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${danger ? "text-destructive" : "text-foreground"}`}>
    <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${danger ? "bg-destructive/10" : "bg-muted text-primary"}`}><Icon size={18} /></span>
    <span className="min-w-0"><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-muted-foreground">{description}</span></span>
  </button>;
}

const ChatWindowHeader = ({ chat, onReturnToHome }: { chat?: Conversation; onReturnToHome?: () => void }) => {
  const { conversations, activeConversationId, setConversationPinned } = useChatStore();
  const { user } = useAuthStore();
  const { onlineUsers } = useSocketStore();
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSending, setReportSending] = useState(false);
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const openAction = (action: () => void) => { setMenuOpen(false); action(); };

  let otherUser: Participant | null | undefined;

  chat = chat ?? conversations.find((c) => c._id === activeConversationId);

  if (!chat) {
    return (
      <header className="sticky top-0 z-10 flex w-full items-center gap-2 border-b border-border bg-card px-4 py-3 md:hidden">
        {onReturnToHome ? <Button type="button" variant="ghost" size="sm" onClick={onReturnToHome} className="shrink-0 px-2 text-muted-foreground"><ArrowLeft size={16} /><span className="hidden sm:inline">Trang chủ</span></Button>
          : <SidebarTrigger className="-ml-1 text-foreground" />}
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
        conversations: state.conversations.map((item) => item._id === chat?._id
          ? { ...item, isBlocked: true, blockedByMe: true }
          : item),
      });
      useFriendStore.setState((friendState) => ({
        friends: friendState.friends.map((friend) => friend._id === otherUser._id ? { ...friend, isBlocked: true } : friend),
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
    <header className={`sticky top-0 z-10 flex items-center border-b border-border bg-card px-3 py-2 sm:px-4 ${onReturnToHome ? "home-chat-header" : ""}`}>
      <div className="flex w-full items-center gap-2">
        {onReturnToHome
          ? <Button type="button" variant="ghost" onClick={onReturnToHome} className="home-chat-return shrink-0 rounded-xl p-0" aria-label="Về camera" title="Về camera"><ArrowLeft size={18} /></Button>
          : <SidebarTrigger className="-ml-1 text-foreground" />}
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
          <div className="ml-auto">
            <Popover open={menuOpen} onOpenChange={(open) => { setMenuOpen(open); }}>
              <PopoverTrigger render={<Button type="button" variant="ghost" size="icon"
                className="rounded-full text-primary hover:bg-accent" aria-label="Tùy chọn cuộc trò chuyện" title="Tùy chọn cuộc trò chuyện"><Info size={21} /></Button>} />
              <PopoverContent align="end" sideOffset={8} className="w-[min(300px,calc(100vw-24px))] gap-1 rounded-2xl border border-border bg-card p-2 shadow-lg">
                <>
                  <div className="px-3 pb-2 pt-2"><p className="text-sm font-bold text-foreground">Cuộc trò chuyện</p>
                    <p className="truncate text-xs text-muted-foreground">{chat.type === "direct" ? otherUser?.displayName : chat.group?.name}</p></div>
                  <ConversationAction icon={Info} label="Thông tin" description="Thành viên và ảnh đã chia sẻ" onClick={() => openAction(() => setInfoOpen(true))} />
                  <ConversationAction icon={Search} label="Tìm tin nhắn" description="Tìm trong lịch sử trò chuyện" onClick={() => openAction(() => setSearchOpen(true))} />
                  <ConversationAction icon={Pin} label={chat.isPinned ? "Bỏ ghim" : "Ghim cuộc trò chuyện"} description="Sắp xếp danh sách trò chuyện" onClick={() => openAction(() => {
                    void setConversationPinned(chat._id, !chat.isPinned)
                      .then(() => toast.success(chat.isPinned ? "Đã bỏ ghim cuộc trò chuyện" : "Đã ghim cuộc trò chuyện"))
                      .catch(() => toast.error("Không thể cập nhật ghim. Hãy thử lại."));
                  })} />
                  {chat.type === "direct" && <>
                    <Separator className="my-1" />
                    <ConversationAction icon={Flag} label="Báo cáo" description="Gửi báo cáo để được xem xét" onClick={() => openAction(() => setReportDialogOpen(true))} />
                    <ConversationAction icon={ShieldBan} label="Chặn người dùng" description="Dừng nhắn tin riêng" danger onClick={() => openAction(() => setBlockDialogOpen(true))} />
                  </>}
                </>
              </PopoverContent>
            </Popover>
            <ConversationMessageSearch conversation={chat} open={searchOpen} onOpenChange={setSearchOpen} hideTrigger />
            <ConversationInfoSheet conversation={chat} open={infoOpen} onOpenChange={setInfoOpen} hideTrigger />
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
          <DialogDescription>Tin nhắn riêng sẽ bị chặn ở cả hai chiều. Quan hệ bạn bè và lịch sử trò chuyện được giữ lại; gỡ chặn để tiếp tục nhắn tin.</DialogDescription>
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
