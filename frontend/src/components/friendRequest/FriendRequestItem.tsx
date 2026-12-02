import type { FriendRequest } from "@/types/user";
import type { ReactNode } from "react";
import UserAvatar from "../chat/UserAvatar";

interface RequestItemProps {
  requestInfo: FriendRequest;
  actions: ReactNode;
  type: "sent" | "received";
}

const FriendRequestItem = ({ requestInfo, actions, type }: RequestItemProps) => {
  if (!requestInfo) {
    return;
  }
  const info = type === "sent" ? requestInfo.to : requestInfo.from;

  if (!info) {
    return;
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg shadow-md border border-primary-foreground p-3">
      <div className="flex items-center gap-3 min-w-0">
        <UserAvatar
          type="sidebar"
          name={info.displayName}
        />
        <div className="min-w-0">
          <p className="font-medium truncate">{info.displayName}</p>
          <p className="text-sm text-muted-foreground truncate">@{info.username}</p>
        </div>
      </div>
      <div className="shrink-0">{actions}</div>
    </div>
  );
};

export default FriendRequestItem;
