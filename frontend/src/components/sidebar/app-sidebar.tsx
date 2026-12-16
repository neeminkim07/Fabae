import { useState } from "react";
import { Link } from "react-router";
import { Bell } from "lucide-react";
import { NavUser } from "@/components/sidebar/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { Button } from "../ui/button";
import AddFriendModal from "../chat/AddFriendModal";
import ConversationList from "../chat/ConversationList";
import FriendRequestDialog from "../friendRequest/FriendRequestDialog";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { useNotificationStore } from "@/stores/useNotificationStore";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user } = useAuthStore();
  const { convoLoading } = useChatStore();
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadFriendCount = useFriendStore((state) => state.unreadFriendRequestIds.length);
  const unreadNotifCount = useNotificationStore((state) => state.unreadCount);
  const totalAlerts = unreadFriendCount + unreadNotifCount;

  return (
    <>
      <Sidebar
        variant="inset"
        className="border-r border-sidebar-border"
        {...props}
      >
        {/* Header */}
        <SidebarHeader className="border-b border-sidebar-border px-3.5 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <img src="/logo.svg" alt="" className="size-7" />
              <Link to="/" className="text-lg font-bold tracking-tight text-sidebar-foreground" title="Về trang chủ">Fabae</Link>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="relative rounded-lg text-muted-foreground hover:bg-accent hover:text-primary"
                onClick={() => setNotifOpen(true)}
                aria-label="Thông báo và lời mời kết bạn"
                title="Thông báo & lời mời kết bạn"
              >
                <Bell className="size-4" />
                {totalAlerts > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-4 text-white">
                    {totalAlerts > 9 ? "9+" : totalAlerts}
                  </span>
                )}
              </Button>
            </div>
          </div>
        </SidebarHeader>

        {/* Content */}
        <SidebarContent className="beautiful-scrollbar">
          <SidebarGroup className="flex-1 py-1">
            <div className="flex items-center justify-between pr-1">
              <SidebarGroupLabel className="h-7 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Tin nhắn</SidebarGroupLabel>
              <div className="flex items-center gap-1">
                <AddFriendModal />
              </div>
            </div>
            <SidebarGroupContent>
              <ConversationList loading={convoLoading} />
            </SidebarGroupContent>
          </SidebarGroup>

        </SidebarContent>

        {/* Footer */}
        <SidebarFooter className="border-t border-sidebar-border">{user && <NavUser user={user} />}</SidebarFooter>
      </Sidebar>

      <FriendRequestDialog open={notifOpen} setOpen={setNotifOpen} />
    </>
  );
}
