import { useThemeStore } from "@/stores/useThemeStore";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Smile } from "lucide-react";
import Picker from "emoji-picker-react";

interface EmojiPickerProps {
  onChange: (value: string) => void;
}

const EmojiPicker = ({ onChange }: EmojiPickerProps) => {
  const { isDark } = useThemeStore();

  return (
    <Popover>
      <PopoverTrigger aria-label="Mở bảng emoji" title="Emoji" className="flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Smile className="size-4" />
        <span className="text-xs font-medium">Emoji</span>
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="end"
        sideOffset={8}
        className="mb-2 max-h-[min(430px,70dvh)] overflow-hidden border-border bg-popover p-0 shadow-md"
      >
        <Picker
          theme={isDark ? "dark" : "light"}
          height={360}
          width={330}
          onEmojiClick={(emoji) => onChange(emoji.emoji)}
        />
      </PopoverContent>
    </Popover>
  );
};

export default EmojiPicker;
