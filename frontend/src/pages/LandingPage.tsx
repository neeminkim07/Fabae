import { useState } from "react";
import { Link } from "react-router";
import { ArrowDown, Camera, Clock3, Images, Menu, MessageCircle, Pin, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const focusRing = "rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function PhotoMoment() {
  return (
    <svg
      className="block h-full w-full"
      viewBox="0 0 400 200"
      role="img"
      aria-label="Minh họa khoảnh khắc ngoài trời trong tin nhắn"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="400" height="200" fill="#dce8df" />
      <circle cx="300" cy="46" r="25" fill="#f0cf4f" />
      <path d="M0 132 96 69l88 65 83-55 133 70v51H0Z" fill="#7c9888" />
      <path d="m0 156 111-49 85 46 87-58 117 57v48H0Z" fill="#536d61" />
      <path d="M0 174c69-22 105-8 157-20 56-12 89-1 131 4 43 5 74-8 112-18v40H0Z" fill="#d7bb86" />
      <path d="M42 160c23-12 47-14 71-6m194 11c15-7 29-9 44-7" fill="none" stroke="#f4f3ee" strokeWidth="3" strokeLinecap="round" opacity=".82" />
      <path d="M76 117v36m-11-20 11-8 12 8" fill="none" stroke="#3c594d" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M266 111v45m-13-18 13-9 13 9" fill="none" stroke="#3c594d" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ConversationPreview() {
  return (
    <div
      className="relative w-full overflow-hidden rounded-[20px] border border-border bg-card text-card-foreground shadow-[0_18px_48px_-24px_rgba(34,35,31,0.24)]"
      role="img"
      aria-label="Minh họa Fabae với Story, tin nhắn và ảnh chia sẻ trong một cuộc trò chuyện"
    >
      <div aria-hidden="true" className="pointer-events-none select-none">
        <header className="flex items-center justify-between border-b border-border/70 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <img src="/logo.svg" alt="" className="size-6 object-contain" />
            <span className="text-sm font-medium">Fabae</span>
          </div>
          <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">Trò chuyện</span>
        </header>

        <div className="border-b border-border/70 px-4 py-4 sm:px-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium">Story bạn bè</h2>
          </div>
          <div className="flex gap-4">
            {[
              { initials: "NA", name: "Nhi", unseen: true },
              { initials: "ML", name: "Minh", unseen: true },
              { initials: "AT", name: "An", unseen: false },
              { initials: "KT", name: "Khanh", unseen: false },
            ].map((story) => (
              <div key={story.name} className="flex min-w-0 flex-col items-center gap-1.5">
                <span className={`flex size-11 items-center justify-center rounded-full border-[2px] p-0.5 ${story.unseen ? "border-primary" : "border-border"}`}>
                  <span className="flex size-full items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">{story.initials}</span>
                </span>
                <span className="text-xs text-muted-foreground">{story.name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid min-h-[286px] grid-cols-1 sm:min-h-[310px] sm:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)]">
          <aside className="hidden border-r border-border/70 p-4 sm:block">
            <h3 className="mb-3 text-xs font-medium text-muted-foreground">Gần đây</h3>
            <div className="rounded-xl bg-accent px-3 py-3">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-background text-xs font-medium">NA</span>
                <span className="truncate text-sm font-medium">Nhi An</span>
              </div>
              <p className="mt-2 truncate text-xs text-muted-foreground">Ảnh mới gửi</p>
            </div>
            <div className="mt-2 flex items-center gap-2 px-3 py-3">
              <span className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">ML</span>
              <span className="truncate text-sm text-muted-foreground">Minh Linh</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-3">
              <span className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">AT</span>
              <span className="truncate text-sm text-muted-foreground">An Thư</span>
            </div>
          </aside>

          <section className="flex min-w-0 flex-col p-3 sm:p-4">
            <div className="flex items-center gap-2 border-b border-border/60 pb-3">
              <span className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-medium">NA</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">Nhi An</p>
                <p className="text-xs text-muted-foreground">Đang hoạt động</p>
              </div>
              <span className="ml-auto size-2 rounded-full bg-online" aria-hidden="true" />
            </div>

            <div className="flex flex-1 flex-col justify-end gap-2 py-3">
              <p className="w-fit max-w-[82%] rounded-2xl rounded-bl-md bg-muted px-3 py-2 text-xs leading-5 text-foreground sm:text-sm">Chiều nay trời đẹp ghê</p>
              <div className="ml-auto w-[min(88%,220px)] overflow-hidden rounded-2xl rounded-br-md border border-border/70 bg-background p-1.5">
                <div className="h-[112px] overflow-hidden rounded-xl sm:h-[126px]">
                  <PhotoMoment />
                </div>
                <p className="px-2 pb-1 pt-2 text-xs text-muted-foreground">Ảnh · Nhi An</p>
              </div>
              <p className="ml-auto w-fit rounded-2xl rounded-br-md bg-chat-bubble-sent px-3 py-2 text-xs leading-5 text-chat-bubble-sent-foreground sm:text-sm">Gửi mình tấm này nhé</p>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
              <MessageCircle className="size-4" aria-hidden="true" />
              <span>Nhắn tin hoặc gửi ảnh</span>
              <Camera className="ml-auto size-4" aria-hidden="true" />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

const features = [
  {
    icon: Clock3,
    title: "Story theo nhịp riêng",
    description: "Chia sẻ khoảnh khắc qua Story có thời hạn và quyền xem riêng.",
  },
  {
    icon: Images,
    title: "Lưu điều muốn giữ",
    description: "Xem lại những ảnh đã lưu trong thư viện của bạn.",
  },
  {
    icon: Search,
    title: "Tìm lại cuộc trò chuyện",
    description: "Lọc tin chưa đọc, nhóm chat, hoặc tìm nội dung trong lịch sử trò chuyện.",
  },
  {
    icon: Pin,
    title: "Ghim người và nhóm quan trọng",
    description: "Đưa cuộc trò chuyện ưu tiên lên đầu danh sách, đồng bộ theo tài khoản.",
  },
  {
    icon: Images,
    title: "Xem lại ảnh đã chia sẻ",
    description: "Mở bảng thông tin cuộc trò chuyện để xem thành viên và ảnh còn khả dụng.",
  },
];

const steps = [
  { title: "Chọn một cuộc trò chuyện", description: "Tìm bạn bè hoặc mở nhóm bạn đang trò chuyện." },
  { title: "Gửi tin nhắn hoặc ảnh", description: "Chia sẻ điều đang diễn ra theo cách của bạn." },
  { title: "Lưu khoảnh khắc muốn giữ", description: "Đưa ảnh đã lưu vào thư viện để xem lại." },
];

const LandingPage = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="min-h-svh overflow-hidden bg-background text-foreground">
      <header className="relative z-10 border-b border-border/70 bg-background">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
          <Link to="/" className={`flex items-center gap-2 ${focusRing}`} aria-label="Fabae, trang chủ">
            <img src="/logo.svg" alt="" className="size-7 object-contain" />
            <span className="text-lg font-semibold">Fabae</span>
          </Link>

          <nav className="hidden items-center gap-8 md:flex" aria-label="Điều hướng chính">
            <a className={`text-sm text-muted-foreground transition-colors hover:text-foreground ${focusRing}`} href="#tinh-nang">Tính năng</a>
            <a className={`text-sm text-muted-foreground transition-colors hover:text-foreground ${focusRing}`} href="#cach-hoat-dong">Cách hoạt động</a>
          </nav>

          <div className="hidden items-center gap-5 md:flex">
            <Link to="/signin" className={`text-sm text-muted-foreground transition-colors hover:text-foreground ${focusRing}`}>Đăng nhập</Link>
            <Button asChild size="default" className="h-11 rounded-lg px-5">
              <Link to="/signup">Tạo tài khoản</Link>
            </Button>
          </div>

          <button
            type="button"
            id="mobile-menu-toggle"
            className={`inline-flex size-10 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-accent md:hidden ${focusRing}`}
            aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>

        <nav
          id="mobile-navigation"
          hidden={!menuOpen}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              closeMenu();
              document.getElementById("mobile-menu-toggle")?.focus();
            }
          }}
          className="absolute inset-x-0 top-full border-b border-border bg-background px-5 py-4 shadow-sm md:hidden"
          aria-label="Điều hướng di động"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            <a onClick={closeMenu} className={`rounded-lg px-3 py-3 text-sm hover:bg-accent ${focusRing}`} href="#tinh-nang">Tính năng</a>
            <a onClick={closeMenu} className={`rounded-lg px-3 py-3 text-sm hover:bg-accent ${focusRing}`} href="#cach-hoat-dong">Cách hoạt động</a>
            <Link onClick={closeMenu} className={`rounded-lg px-3 py-3 text-sm hover:bg-accent ${focusRing}`} to="/signin">Đăng nhập</Link>
            <Button asChild className="mt-2 h-11 rounded-lg">
              <Link onClick={closeMenu} to="/signup">Tạo tài khoản</Link>
            </Button>
          </div>
        </nav>
      </header>

      <main>
        <section className="border-b border-border/70">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[0.82fr_1.18fr] lg:gap-14 lg:px-12 lg:pb-24 lg:pt-24">
            <div className="max-w-xl">
              <h1 className="max-w-[12ch] text-[2.5rem] font-medium leading-[1.06] tracking-[-0.035em] sm:text-5xl lg:text-[3.75rem]">Chuyện trò bằng ảnh, gần nhau mỗi ngày</h1>
              <p className="mt-6 max-w-[36rem] text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">Nhắn tin với bạn bè, gửi ảnh và chia sẻ Story trong cùng một nơi.</p>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Button asChild size="lg" className="h-12 rounded-xl bg-gradient-chat px-6 text-white shadow-bubble hover:opacity-95">
                  <Link to="/signup">Tạo tài khoản</Link>
                </Button>
                <Link to="/signin" className={`inline-flex min-h-11 items-center text-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground ${focusRing}`}>Đã có tài khoản? Đăng nhập</Link>
              </div>
              <a className={`mt-10 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground ${focusRing}`} href="#tinh-nang">
                Khám phá Fabae <ArrowDown className="size-4" aria-hidden="true" />
              </a>
            </div>

            <div className="relative mx-auto w-full max-w-[680px] lg:mx-0 lg:max-w-none">
              <ConversationPreview />
            </div>
          </div>
        </section>

        <section id="tinh-nang" className="scroll-mt-8 border-b border-border/70">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20 lg:px-12 lg:py-24">
            <div className="max-w-xl">
              <h2 className="text-3xl font-medium leading-tight tracking-[-0.025em] sm:text-4xl">Một cuộc trò chuyện có thể bắt đầu bằng một tấm ảnh</h2>
              <p className="mt-4 text-base leading-7 text-muted-foreground">Tin nhắn, ảnh và Story ở cạnh nhau, để bạn chia sẻ khoảnh khắc theo cách tự nhiên.</p>
            </div>
            <div className="border-y border-border">
              <article className="py-6 sm:py-8">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MessageCircle className="size-[18px]" strokeWidth={1.7} aria-hidden="true" />
                  <span className="text-sm">Trong cuộc trò chuyện</span>
                </div>
                <h3 className="mt-4 max-w-[18ch] text-2xl font-medium leading-tight sm:text-3xl">Chữ và ảnh cùng kể một câu chuyện</h3>
                <p className="mt-3 max-w-[42ch] text-sm leading-6 text-muted-foreground">Gửi tin nhắn hoặc chia sẻ ảnh ngay trong cuộc trò chuyện với bạn bè.</p>
              </article>
              <div className="divide-y divide-border border-t border-border">
                {features.map(({ icon: Icon, title, description }) => (
                  <article key={title} className="grid gap-2 py-5 sm:grid-cols-[minmax(150px,0.7fr)_1fr] sm:gap-6">
                    <h3 className="flex items-center gap-2 text-base font-medium">
                      <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.7} aria-hidden="true" />
                      {title}
                    </h3>
                    <p className="max-w-[42ch] text-sm leading-6 text-muted-foreground sm:pl-6">{description}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="cach-hoat-dong" className="border-b border-border/70">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:px-12 lg:py-24">
            <div>
              <h2 className="max-w-[13ch] text-3xl font-medium leading-tight tracking-[-0.025em] sm:text-4xl">Từ một lời nhắn đến một kỷ niệm</h2>
              <p className="mt-4 max-w-[38ch] text-base leading-7 text-muted-foreground">Bắt đầu với người bạn muốn gặp, rồi để câu chuyện tiếp tục bằng chữ, ảnh hoặc Story.</p>
            </div>
            <ol className="divide-y divide-border border-y border-border">
              {steps.map((step, index) => (
                <li key={step.title} className="grid grid-cols-[40px_1fr] gap-4 py-5 sm:grid-cols-[48px_1fr] sm:gap-5 sm:py-6">
                  <span className="pt-0.5 text-sm tabular-nums text-muted-foreground">0{index + 1}</span>
                  <div>
                    <h3 className="text-base font-medium">{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-card">
          <div className="mx-auto flex max-w-7xl flex-col gap-7 px-5 py-16 sm:px-8 sm:py-20 md:flex-row md:items-end md:justify-between lg:px-12 lg:py-24">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-medium leading-tight tracking-[-0.025em] sm:text-4xl">Bắt đầu bằng một cuộc trò chuyện</h2>
              <p className="mt-4 text-base leading-7 text-muted-foreground">Tạo tài khoản Fabae và kết nối với bạn bè của bạn.</p>
            </div>
            <Button asChild size="lg" className="h-12 shrink-0 rounded-xl bg-gradient-chat px-6 text-white shadow-bubble hover:opacity-95">
              <Link to="/signup">Tạo tài khoản</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <Link to="/" className={`flex items-center gap-2 text-foreground ${focusRing}`}>
            <img src="/logo.svg" alt="" className="size-5 object-contain" />
            <span className="font-medium">Fabae</span>
          </Link>
          <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Liên kết pháp lý">
            <Link className={`underline decoration-border underline-offset-4 hover:text-foreground ${focusRing}`} to="/terms">Điều khoản dịch vụ</Link>
            <Link className={`underline decoration-border underline-offset-4 hover:text-foreground ${focusRing}`} to="/privacy">Chính sách bảo mật</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
