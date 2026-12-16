import { Link } from "react-router";
import { ArrowLeft, Bookmark, Camera, ImagePlus, Sparkles } from "lucide-react";
import { SidebarInset, SidebarTrigger } from "../ui/sidebar";
import { Button } from "../ui/button";

const ChatWelcomeScreen = ({ onReturnToHome }: { onReturnToHome?: () => void }) => {
  return (
    <SidebarInset className="flex h-full min-w-0 w-full bg-transparent">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3">
        {onReturnToHome
          ? <Button type="button" variant="ghost" onClick={onReturnToHome} className="home-chat-return shrink-0 rounded-xl p-0" aria-label="Về camera" title="Về camera"><ArrowLeft size={18} /></Button>
          : <SidebarTrigger aria-label="Mở danh sách cuộc trò chuyện" />}
        <span className="text-sm font-medium">Cuộc trò chuyện</span>
      </header>
      <div className="chat-canvas-wash flex flex-1 items-center justify-center rounded-2xl border border-border bg-card px-6 py-10 text-center shadow-soft">
        <div className="max-w-lg space-y-6">
          <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-gradient-primary text-white shadow-glow">
            <Sparkles className="size-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Chia sẻ ảnh, bắt đầu câu chuyện</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Chọn một cuộc trò chuyện bên trái để nhắn tin, gửi ảnh hoặc chỉnh sửa ảnh trực tiếp với bộ lọc OpenCV.
            </p>
          </div>

          <div className="grid gap-3 text-left sm:grid-cols-3">
            <div className="rounded-2xl border border-border/80 bg-card/90 p-3.5 shadow-xs">
              <div className="mb-2 flex size-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <Camera className="size-4" />
              </div>
              <p className="text-xs font-semibold text-foreground">Gửi ảnh</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">Chụp hoặc chọn ảnh để gửi trong cuộc trò chuyện.</p>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card/90 p-3.5 shadow-xs">
              <div className="mb-2 flex size-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <ImagePlus className="size-4" />
              </div>
              <p className="text-xs font-semibold text-foreground">Dán ảnh Ctrl+V</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">Dán hoặc kéo thả ảnh ngay vào khung chat.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button variant="outline" size="sm" className="rounded-xl bg-card/90" asChild>
              <Link to="/library">
                <Bookmark className="size-4 text-amber-500" />
                Mở thư viện ảnh
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </SidebarInset>
  );
};

export default ChatWelcomeScreen;
