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
            "group/card relative overflow-hidden rounded-xl border border-transparent bg-transparent p-0 shadow-none transition-smooth hover:bg-muted/50",
            isActive &&
            "border-primary/30 bg-accent/85 text-foreground before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-r-full before:bg-primary"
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
                <div className="mb-0.5 flex items-center justify-between gap-2">
                <h3 className={cn("truncate text-sm font-semibold", unreadCount && unreadCount > 0 && "text-foreground")}>{name}</h3>
                <span className="ml-auto shrink-0 text-[11px] tabular-nums text-muted-foreground">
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
