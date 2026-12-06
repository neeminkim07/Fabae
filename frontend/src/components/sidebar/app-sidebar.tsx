import { NavUser } from "@/components/sidebar/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Bookmark, ClipboardList, LayoutDashboard, Moon, ShieldAlert, Sun, UserRoundCog } from "lucide-react";
import { Switch } from "../ui/switch";
import CreateNewChat from "../chat/CreateNewChat";
import NewGroupChatModal from "../chat/NewGroupChatModal";
import GroupChatList from "../chat/GroupChatList";
import AddFriendModal from "../chat/AddFriendModal";
import DirectMessageList from "../chat/DirectMessageList";
import { useThemeStore } from "@/stores/useThemeStore";
import { useAuthStore } from "@/stores/useAuthStore";
import ConversationSkeleton from "../skeleton/ConversationSkeleton.tsx";
import { useChatStore } from "@/stores/useChatStore";
import { Link } from "react-router";
import StorySection from "@/components/story/StorySection";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { isDark, toggleTheme } = useThemeStore();
  const { user } = useAuthStore();
  const { convoLoading } = useChatStore();

  return (
    <Sidebar
      variant="inset"
      className="border-r border-sidebar-border"
      {...props}
    >
      {/* Header */}
      <SidebarHeader className="border-b border-sidebar-border px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <img src="/logo.svg" alt="" className="size-7" />
            <h1 className="text-lg font-semibold tracking-tight text-sidebar-foreground">Fabae</h1>
          </div>
          <div role="group" aria-label="Giao diện" className="flex items-center gap-2 rounded-full border border-sidebar-border px-2 py-1">
            <Sun className="size-4 text-muted-foreground" aria-hidden="true" />
            <Switch aria-label="Chuyển giao diện sáng hoặc tối" checked={isDark} onCheckedChange={toggleTheme} />
            <Moon className="size-4 text-muted-foreground" aria-hidden="true" />
          </div>
        </div>
      </SidebarHeader>

      {/* Content */}
      <SidebarContent className="beautiful-scrollbar">
        <SidebarGroup className="pb-1">
          <SidebarGroupContent>
            <CreateNewChat />
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel className="h-7 px-2 text-[11px] font-semibold uppercase tracking-wide">Stories</SidebarGroupLabel>
          <SidebarGroupContent>
            <StorySection />
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="h-7 px-2 text-[11px] font-semibold uppercase tracking-wide">Bạn bè · Tin nhắn</SidebarGroupLabel>
          <SidebarGroupAction
            title="Kết Bạn"
            className="cursor-pointer"
          >
            <AddFriendModal />
          </SidebarGroupAction>

          <SidebarGroupContent>
            {convoLoading ? <div role="status"><p className="px-2 pb-2 text-xs text-muted-foreground">Đang tải cuộc trò chuyện…</p><ConversationSkeleton /></div> : <DirectMessageList />}
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <div className="flex items-center justify-between">
            <SidebarGroupLabel className="h-7 px-2 text-[11px] font-semibold uppercase tracking-wide">Nhóm chat</SidebarGroupLabel>
            <NewGroupChatModal />
          </div>

          <SidebarGroupContent>
            {convoLoading ? <div role="status"><p className="px-2 pb-2 text-xs text-muted-foreground">Đang tải nhóm chat…</p><ConversationSkeleton /></div> : <GroupChatList />}
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-auto border-t border-sidebar-border pt-3">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link to="/library" />}>
                  <Bookmark />
                  <span>Thư viện ảnh</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            {user?.role === "admin" && (
              <SidebarMenu className="mt-2 border-t border-sidebar-border pt-2">
                <SidebarMenuItem><SidebarMenuButton render={<Link to="/admin" />}><LayoutDashboard /><span>Tổng quan quản trị</span></SidebarMenuButton></SidebarMenuItem>
                <SidebarMenuItem><SidebarMenuButton render={<Link to="/admin/users" />}><UserRoundCog /><span>Quản lý tài khoản</span></SidebarMenuButton></SidebarMenuItem>
                <SidebarMenuItem><SidebarMenuButton render={<Link to="/admin/reports" />}><ShieldAlert /><span>Kiểm duyệt báo cáo</span></SidebarMenuButton></SidebarMenuItem>
                <SidebarMenuItem><SidebarMenuButton render={<Link to="/admin/audit-logs" />}><ClipboardList /><span>Nhật ký kiểm duyệt</span></SidebarMenuButton></SidebarMenuItem>
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Footer */}
      <SidebarFooter className="border-t border-sidebar-border">{user && <NavUser user={user} />}</SidebarFooter>
    </Sidebar>
  );
}
