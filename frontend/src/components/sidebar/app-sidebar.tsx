import { useState } from "react";
import { Link } from "react-router";
import { Bell, Bookmark, LayoutDashboard, Moon, Sun } from "lucide-react";
import { NavUser } from "@/components/sidebar/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Switch } from "../ui/switch";
import { Button } from "../ui/button";
import CreateNewChat from "../chat/CreateNewChat";
import NewGroupChatModal from "../chat/NewGroupChatModal";
import AddFriendModal from "../chat/AddFriendModal";
import ConversationList from "../chat/ConversationList";
import ChatThemePicker from "../chat/ChatThemePicker";
import FriendRequestDialog from "../friendRequest/FriendRequestDialog";
import StorySection from "@/components/story/StorySection";
import { useThemeStore } from "@/stores/useThemeStore";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { useNotificationStore } from "@/stores/useNotificationStore";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { isDark, toggleTheme } = useThemeStore();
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
              <h1 className="text-lg font-bold tracking-tight text-sidebar-foreground">Fabae</h1>
            </div>
            <div className="flex items-center gap-1">
              <ChatThemePicker compact />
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
              <div role="group" aria-label="Giao diện" className="flex items-center gap-1 rounded-full border border-sidebar-border bg-background/80 px-1.5 py-1">
                <Sun className={`size-3.5 transition-colors ${!isDark ? "text-amber-500" : "text-muted-foreground"}`} aria-hidden="true" />
                <Switch aria-label="Chuyển giao diện sáng hoặc tối" checked={isDark} onCheckedChange={toggleTheme} />
                <Moon className={`size-3.5 transition-colors ${isDark ? "text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
              </div>
            </div>
          </div>
        </SidebarHeader>

        {/* Content */}
        <SidebarContent className="beautiful-scrollbar">
          <SidebarGroup className="pb-1 pt-2.5">
            <SidebarGroupContent>
              <CreateNewChat />
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup className="py-1">
            <SidebarGroupLabel className="h-6 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Story · 24 giờ</SidebarGroupLabel>
            <SidebarGroupContent className="px-1">
              <StorySection />
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup className="flex-1 py-1">
            <div className="flex items-center justify-between pr-1">
              <SidebarGroupLabel className="h-7 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Tin nhắn</SidebarGroupLabel>
              <div className="flex items-center gap-1">
                <AddFriendModal />
                <NewGroupChatModal />
              </div>
            </div>
            <SidebarGroupContent>
              <ConversationList loading={convoLoading} />
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup className="mt-auto border-t border-sidebar-border py-2">
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                <SidebarMenuItem>
                  <SidebarMenuButton render={<Link to="/library" />} className="h-9 rounded-xl font-medium hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
                    <span className="flex size-6 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      <Bookmark className="size-3.5" />
                    </span>
                    <span>Thư viện ảnh</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {user?.role === "admin" && (
                  <SidebarMenuItem>
                    <SidebarMenuButton render={<Link to="/admin" />} className="h-9 rounded-xl font-medium hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
                      <span className="flex size-6 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        <LayoutDashboard className="size-3.5" />
                      </span>
                      <span>Không gian quản trị</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
              </SidebarMenu>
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
