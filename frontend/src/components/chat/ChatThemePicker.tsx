import { Check, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { CHAT_THEMES, useThemeStore } from "@/stores/useThemeStore";
import { cn } from "@/lib/utils";

export default function ChatThemePicker({ compact = false }: { compact?: boolean }) {
  const { chatTheme, setChatTheme } = useThemeStore();

  return (
    <Popover>
      <PopoverTrigger
        render={
          compact ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-lg text-muted-foreground hover:bg-accent hover:text-primary"
              aria-label="Đổi màu sắc khung chat"
              title="Đổi màu sắc khung chat"
            >
              <Palette className="size-4" />
            </Button>
          ) : (
            <Button type="button" variant="outline" size="sm" className="w-full justify-start gap-2 rounded-xl">
              <Palette className="size-4 text-primary" />
              Đổi chủ đề màu sắc chat
            </Button>
          )
        }
      />
      <PopoverContent align="end" className="w-64 rounded-2xl p-3">
        <PopoverHeader className="pb-2">
          <PopoverTitle className="text-sm">Chủ đề màu sắc</PopoverTitle>
          <PopoverDescription className="text-xs">Tùy chỉnh sắc màu bong bóng tin nhắn và nền chat.</PopoverDescription>
        </PopoverHeader>
        <div className="grid grid-cols-2 gap-2">
          {CHAT_THEMES.map((theme) => {
            const active = chatTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={active}
                onClick={() => setChatTheme(theme.id)}
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary bg-accent text-foreground shadow-xs"
                    : "border-border/80 bg-card hover:border-primary/40 hover:bg-muted/50",
                )}
              >
                <span
                  className="flex size-5 shrink-0 items-center justify-center rounded-full text-white shadow-xs"
                  style={{ background: theme.swatch }}
                >
                  {active && <Check className="size-3 stroke-[3]" />}
                </span>
                <span className="truncate">{theme.label}</span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
