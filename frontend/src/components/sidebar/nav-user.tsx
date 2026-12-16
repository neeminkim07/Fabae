import { Bell, Bookmark, ChevronsUpDown, House, LayoutDashboard, UserIcon, UsersRound } from "lucide-react";
import { useNavigate } from "react-router";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { User } from "@/types/user";
import Logout from "../auth/Logout";
import { useState } from "react";
import FriendRequestDialog from "../friendRequest/FriendRequestDialog";
import { useFriendStore } from "@/stores/useFriendStore";
import { useNotificationStore } from "@/stores/useNotificationStore";

export function NavUser({ user }: { user: User }) {
  const navigate = useNavigate();
  const { isMobile } = useSidebar();
  const [friendRequestOpen, setfriendRequestOpen] = useState(false);
  const hasUnreadFriendRequests = useFriendStore((state) => state.unreadFriendRequestIds.length > 0);
  const hasUnreadNotifications = useNotificationStore((state) => state.unreadCount > 0);
  const hasUnreadItems = hasUnreadFriendRequests || hasUnreadNotifications;

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <div className="relative shrink-0">
                    <Avatar className="h-8 w-8 rounded-lg">
                      <AvatarImage
                        src={user.avatarUrl}
                        alt={user.displayName}
                      />
                      <AvatarFallback className="rounded-lg">
                        {user.displayName.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    {hasUnreadItems && (
                      <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-sidebar bg-destructive" />
                    )}
                  </div>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{user.displayName}</span>
                    <span className="truncate text-xs">{user.username}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              }
            />
            <DropdownMenuContent
              className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={4}
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <Avatar className="h-8 w-8 rounded-lg">
                      <AvatarImage
                        src={user.avatarUrl}
                        alt={user.username}
                      />
                      <AvatarFallback className="rounded-lg">
                        {user.displayName.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">{user.displayName}</span>
                      <span className="truncate text-xs">{user.username}</span>
                    </div>
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => navigate("/")}>
                  <House className="text-muted-foreground" />
                  Trang chủ
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/notifications")}>
                  <Bell className="text-muted-foreground" />
                  Thông báo
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/library")}>
                  <Bookmark className="text-muted-foreground" />
                  Thư viện ảnh
                </DropdownMenuItem>
                {user.role === "admin" && <DropdownMenuItem onClick={() => navigate("/admin")}>
                  <LayoutDashboard className="text-muted-foreground" />
                  Không gian quản trị
                </DropdownMenuItem>}
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => navigate("/profile")}>
                  <UserIcon className="text-muted-foreground dark:group-focus:!text-accent-foreground" />
                  Hồ sơ &amp; Cài đặt
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setfriendRequestOpen(true)}>
                  <span className="relative">
                    <UsersRound className="text-muted-foreground dark:group-focus:!text-accent-foreground" />
                    {hasUnreadItems && (
                      <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-destructive ring-2 ring-popover" />
                    )}
                  </span>
                  Lời mời kết bạn
                </DropdownMenuItem>
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                className="cursor-pointer"
                variant="destructive"
              >
                <Logout />
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <FriendRequestDialog
        open={friendRequestOpen}
        setOpen={setfriendRequestOpen}
      />

    </>
  );
}
