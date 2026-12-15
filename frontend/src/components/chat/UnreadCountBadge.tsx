import { Badge } from "../ui/badge";

const UnreadCountBadge = ({ unreadCount }: { unreadCount: number }) => {
  return (
    <div className="pulse-ring absolute z-20 -top-1 -right-1">
      <Badge
        variant="destructive"
        className="flex size-5 items-center justify-center rounded-full border-2 border-card bg-rose-500 p-0 text-[10px] font-bold text-white"
      >
        {unreadCount > 9 ? "9+" : unreadCount}
      </Badge>
    </div>
  );
};

export default UnreadCountBadge;