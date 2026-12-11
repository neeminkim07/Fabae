import { Card } from "@/components/ui/card";
import { formatOnlineTime, cn } from "@/lib/utils";
import { Pin } from "lucide-react";

interface ChatCardProps {
  convoId: string;
  name: string;
  timestamp?: Date;
  isActive: boolean;
  onSelect: (id: string) => void;
  unreadCount?: number;
  leftSection: React.ReactNode;
  subtitle: React.ReactNode;
  isPinned?: boolean;
  onTogglePin?: () => void;
}

const ChatCard = ({
  convoId, name, timestamp, isActive, onSelect, unreadCount, leftSection, subtitle, isPinned = false, onTogglePin,
} : ChatCardProps) => {
  return (
    <Card
        key={convoId}
        className={cn(
            "group/card relative border-none p-0 transition-smooth glass hover:bg-muted/30",
            isActive &&
            "ring-2 ring-primary/60 bg-secondary text-secondary-foreground"
        )}
    >
        <div className="flex items-center gap-1 p-2">
          <button
            type="button"
            aria-pressed={isActive}
            className="min-w-0 flex-1 rounded-md p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => onSelect(convoId)}
          >
           <div className="flex items-center gap-3">
            <div className="relative">{leftSection}</div>

            <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className={cn("font-semibold text-sm truncate", unreadCount && unreadCount > 0 && "text-foreground")}>{name}</h3>
                {isActive && <span className="shrink-0 rounded bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">Đang chọn</span>}
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                    {timestamp ? formatOnlineTime(timestamp) : ""}
                </span>

                </div>

                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 flex-1 min-w-0">{subtitle}</div>
                </div>

            </div>
           </div>
          </button>
          {onTogglePin && <button
            type="button"
            aria-label={isPinned ? `Bỏ ghim ${name}` : `Ghim ${name}`}
            aria-pressed={isPinned}
            title={isPinned ? "Bỏ ghim cuộc trò chuyện" : "Ghim cuộc trò chuyện"}
            className={cn(
              "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isPinned ? "opacity-100 text-foreground" : "opacity-50 md:opacity-0 md:group-hover/card:opacity-100 md:group-focus-within/card:opacity-100"
            )}
            onClick={onTogglePin}
          ><Pin className={cn("size-4", isPinned && "fill-current")} aria-hidden="true" /></button>}
        </div>
    </Card>
  );
};

export default ChatCard;
