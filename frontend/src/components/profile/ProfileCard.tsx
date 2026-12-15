import type { User } from "@/types/user";
import { Card, CardContent } from "../ui/card";
import UserAvatar from "../chat/UserAvatar";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import { useSocketStore } from "@/stores/useSocketStore";
import AvatarUploader from "./AvatarUploader";

interface ProfileCardProps {
  user: User | null;
}

const ProfileCard = ({ user }: ProfileCardProps) => {
  const { onlineUsers } = useSocketStore();
  if (!user) return;

  const bio = user.bio || "Will code for food 💻";

  const isOnline = onlineUsers.includes(user._id) ? true : false;

  return (
    <Card className="overflow-hidden rounded-2xl border-border bg-muted/35 p-0 shadow-none">
      <CardContent className="flex flex-col items-center gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
        <div className="relative">
          <UserAvatar
            type="profile"
            name={user.displayName}
            avatarUrl={user.avatarUrl ?? undefined}
            className="ring-2 ring-primary/25"
          />

          <AvatarUploader />
        </div>

        {/* user info */}
        <div className="flex-1 text-center sm:text-left">
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {user.displayName}
          </h1>

          {bio && (
            <p className="mt-1.5 line-clamp-2 max-w-lg text-sm text-muted-foreground">
              {bio}
            </p>
          )}
        </div>

        {/* status */}
        <Badge
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
            isOnline ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"
          )}
        >
          <div
            className={cn(
              "size-2 rounded-full",
              isOnline ? "bg-emerald-600 dark:bg-emerald-400" : "bg-muted-foreground"
            )}
          />

          {isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
        </Badge>
      </CardContent>
    </Card>
  );
};

export default ProfileCard;
