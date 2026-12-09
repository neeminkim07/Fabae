import { Card } from "@/components/ui/card";
import { formatOnlineTime, cn } from "@/lib/utils";
import { MoreHorizontal } from "lucide-react";

interface ChatCardProps {
  convoId: string;
  name: string;
  timestamp?: Date;
  isActive: boolean;
  onSelect: (id: string) => void;
  unreadCount?: number;
  leftSection: React.ReactNode;
  subtitle: React.ReactNode;
}

const ChatCard = ({
  convoId, name, timestamp, isActive, onSelect, unreadCount, leftSection, subtitle
} : ChatCardProps) => {
  return (
    <Card
        key={convoId}
        role="button"
        tabIndex={0}
        aria-pressed={isActive}
        className={cn(
            "border-none p-3 cursor-pointer transition-smooth glass hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isActive &&
            "ring-2 ring-primary/60 bg-secondary text-secondary-foreground"
        )}
        onClick={() => onSelect(convoId)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect(convoId);
          }
        }}
    >
        <div className="flex items-center gap-3">
            <div className="relative">{leftSection}</div>

            <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className={cn("font-semibold text-sm truncate", unreadCount && unreadCount > 0 && "text-foreground")}>{name}</h3>
                {isActive && <span className="shrink-0 rounded bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">Đang chọn</span>}

                <span className="text-xs text-muted-foreground">
                    {timestamp ? formatOnlineTime(timestamp) : ""}
                </span>

                </div>

                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 flex-1 min-w-0">{subtitle}</div>
                    <MoreHorizontal aria-hidden="true" className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 hover:size-5 transition-smooth" />
                </div>

            </div>
        </div>
    </Card>
  );
};

export default ChatCard;
