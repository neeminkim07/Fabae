import { SidebarInset, SidebarTrigger } from "../ui/sidebar";

const ChatWelcomeScreen = () => {
  return (
    <SidebarInset className="flex h-full min-w-0 w-full bg-transparent">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3 md:hidden">
        <SidebarTrigger aria-label="Mở danh sách cuộc trò chuyện" />
        <span className="text-sm font-medium">Cuộc trò chuyện</span>
      </header>
      <div className="flex flex-1 items-center justify-center rounded-xl border border-border bg-card px-6 text-center">
        <div className="max-w-sm">
          <h2 className="text-xl font-semibold tracking-tight">Chia sẻ ảnh, bắt đầu câu chuyện</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Chọn một cuộc trò chuyện để gửi tin nhắn hoặc ảnh. Các cuộc trò chuyện của bạn sẽ hiện ở đây.
          </p>
        </div>
      </div>
    </SidebarInset>
  );
};

export default ChatWelcomeScreen;
