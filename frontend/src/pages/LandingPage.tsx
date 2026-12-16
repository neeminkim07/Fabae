import { useId, useState } from "react";
import { Link } from "react-router";
import { ArrowDown, ArrowRight, Camera, Heart, Image as ImageIcon, LockKeyhole, Menu, MessageCircle, Sparkles, X } from "lucide-react";
import "./landing-page.css";

function Landscape({ variant = "sunset" }: { variant?: "sunset" | "dawn" }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const dawn = variant === "dawn";
  return <svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="lp-landscape">
    <defs>
      <linearGradient id={id + "sky"} x1="0" y1="0" x2=".25" y2="1">
        <stop stopColor={dawn ? "#778ed4" : "#6253a9"} />
        <stop offset=".52" stopColor={dawn ? "#b9c5ea" : "#e18da9"} />
        <stop offset="1" stopColor={dawn ? "#f4d0ad" : "#ffd19b"} />
      </linearGradient>
      <linearGradient id={id + "water"} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={dawn ? "#a0abd3" : "#d08a9f"} />
        <stop offset="1" stopColor={dawn ? "#465b91" : "#493c78"} />
      </linearGradient>
      <linearGradient id={id + "hill"} x1="0" y1="0" x2=".8" y2="1">
        <stop stopColor="#76639d" /><stop offset="1" stopColor="#34345f" />
      </linearGradient>
      <filter id={id + "grain"} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" stitchTiles="stitch" />
      </filter>
    </defs>
    <path fill={`url(#${id}sky)`} d="M0 0h600v400H0z" />
    <circle cx="410" cy="130" r="43" fill={dawn ? "#f7dfc2" : "#ffe3ae"} />
    <g fill="none" stroke="#ffe1cd" strokeLinecap="round" opacity=".52">
      <path d="M31 79c49-11 87-9 129-3m-91 14c39-5 68-4 96 0M270 49c42-6 74-5 107 1m52 35c35-5 70-5 107 1" strokeWidth="3" />
      <path d="M12 116c54-8 94-7 139-2m322-63c29-3 57-3 85 0" strokeWidth="2" />
    </g>
    <path d="m0 212 54-38 33 19 72-68 65 64 38-31 65 51 42-36 56 35 57-46 58 38 60-24v90H0Z" fill="#a28bb9" />
    <path d="m87 193 72-68 65 64-43-23-22-22-25 27z" fill="#d0a8c1" />
    <path d="m0 231 68-48 51 31 68-49 67 56 48-35 64 44 61-40 66 32 52-39 55 28v66H0Z" fill={`url(#${id}hill)`} />
    <path d="m0 246 79-32 51 23 55-25 66 29 75-23 75 22 69-25 63 22 67-20v54H0Z" fill="#514575" />
    <path d="M0 249c100-9 170 8 263 1 105-7 205-6 337-1v151H0Z" fill={`url(#${id}water)`} />
    <g stroke="#ffd2b4" strokeLinecap="round" opacity=".52">
      <path d="M366 262h86m-66 9h53m-76 10h92m-75 10h55m-77 14h93m-74 13h60m-80 17h88" strokeWidth="2" />
      <path d="M35 276h87m36 13h68m-102 20h55m41 18h67m-244 12h75m366-53h83" strokeWidth="1.5" opacity=".65" />
    </g>
    <path d="M0 282c47-8 77 8 120 33 39 23 67 22 108 35l69 50H0Z" fill="#37325c" />
    <path d="M600 287c-46 6-84 34-127 47-39 12-75 23-120 66h247Z" fill="#302b53" />
    {[18, 43, 70, 99, 130, 474, 500, 531, 558, 587].map((x, i) => {
      const y = i < 5 ? 300 + i * 9 : 345 - (i - 5) * 10;
      const s = .65 + (i % 3) * .19;
      return <g key={x} transform={`translate(${x} ${y}) scale(${s})`} fill="#28264b">
        <path d="M0-44-13-18h7l-12 14h15v9h6v-9h15L6-18h7Z" />
      </g>;
    })}
    <path d="M0 367c72-22 125-3 198 33H0Zm600-12c-72-4-131 21-181 45h181Z" fill="#252443" />
    <path d="M0 0h600v400H0z" filter={`url(#${id}grain)`} opacity=".12" style={{ mixBlendMode: "soft-light" }} />
  </svg>;
}

function AvatarArt({ tone = 0 }: { tone?: number }) {
  const colors = [["#d6a2ed", "#754d88"], ["#f1b39e", "#92586e"], ["#a1c9e9", "#506997"]];
  const [light, dark] = colors[tone % colors.length];
  return <svg viewBox="0 0 48 48" aria-hidden="true" className="lp-avatar-art">
    <rect width="48" height="48" rx="24" fill={light} />
    <path d="M8 48c1-13 8-19 16-19s16 6 17 19" fill={dark} />
    <path d="M12 23c0-12 5-17 13-17 10 0 15 8 13 19l-3 9H13Z" fill="#483351" />
    <ellipse cx="24" cy="22" rx="10" ry="13" fill="#f4c5a8" />
    <path d="M13 20c0-13 9-18 18-13 6 3 8 9 7 16-4-3-7-8-9-13-3 6-9 9-16 10" fill="#483351" />
    <path d="M20 23h1m6 0h1" stroke="#614352" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M21 29q3 3 6 0" fill="none" stroke="#b16d70" strokeWidth="1.5" strokeLinecap="round" />
  </svg>;
}

function ProductPreview() {
  return <div className="lp-preview-stage" role="img" aria-label="Minh họa giao diện Fabae với danh sách bạn bè, ảnh và tin nhắn">
    <div className="lp-orbit lp-orbit-one" /><div className="lp-orbit lp-orbit-two" />
    <div className="lp-preview-window" aria-hidden="true">
      <div className="lp-window-bar">
        <span className="lp-window-dots"><i /><i /><i /></span>
        <span className="lp-window-address"><LockKeyhole size={10} /> fabae</span>
        <span className="lp-window-spacer" />
      </div>
      <div className="lp-preview-header">
        <span className="lp-mini-brand"><img src="/logo.svg" alt="" /> Fabae</span>
        <span className="lp-mini-pill"><span /> Bạn bè</span>
        <AvatarArt />
      </div>
      <div className="lp-preview-body">
        <div className="lp-preview-friends">
          <span className="lp-mini-label">Bạn bè</span>
          {["Minh Anh", "Gia Hân", "Hoàng An"].map((name, index) => <div className="lp-mini-friend" key={name}>
            <AvatarArt tone={index} /><span>{name}<small>{["Ảnh mới", "Xin chào!", "Hẹn gặp nhé"][index]}</small></span>
          </div>)}
        </div>
        <div className="lp-preview-story">
          <div className="lp-mini-story-title"><span>Ảnh trong chat</span><span className="lp-mini-spark"><Sparkles size={13} /></span></div>
          <div className="lp-preview-photo"><Landscape /><span className="lp-photo-tag"><span /> Ảnh mới</span></div>
          <div className="lp-mini-caption"><AvatarArt tone={1} /><span>Gia Hân<small>Vừa xong</small></span><Heart size={17} /></div>
        </div>
      </div>
    </div>
    <div className="lp-floating-message" aria-hidden="true"><span className="lp-float-icon"><MessageCircle size={19} /></span><span>Ảnh đẹp quá!<small>Gia Hân vừa nhắn</small></span><span className="lp-float-heart">♥</span></div>
    <div className="lp-floating-photo" aria-hidden="true"><Landscape variant="dawn" /><span><ImageIcon size={12} /> Khoảnh khắc</span></div>
  </div>;
}

const features = [
  { icon: Camera, title: "Chia sẻ ảnh", text: "Chụp hoặc tải ảnh lên, chia sẻ khoảnh khắc với những người bạn chọn.", tone: "violet" },
  { icon: MessageCircle, title: "Trò chuyện riêng", text: "Nhắn tin, gửi ảnh và trả lời tin nhắn trong cuộc trò chuyện.", tone: "pink" },
  { icon: LockKeyhole, title: "Kết nối bạn bè", text: "Kết bạn và trò chuyện riêng hoặc theo nhóm.", tone: "blue" },
];

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  return <div className="lp-root">
    <header className="lp-header">
      <div className="lp-nav lp-container">
        <Link to="/" className="lp-brand"><img src="/logo.svg" alt="" />Fabae</Link>
        <nav className="lp-desktop-nav" aria-label="Điều hướng chính">
          <a href="#tinh-nang">Tính năng</a><a href="#cach-hoat-dong">Cách hoạt động</a>
        </nav>
        <div className="lp-nav-actions"><Link className="lp-signin" to="/signin">Đăng nhập</Link><Link className="lp-button lp-button-small" to="/signup">Tạo tài khoản <ArrowRight size={16} /></Link></div>
        <button className="lp-menu-toggle" type="button" aria-label={menuOpen ? "Đóng menu" : "Mở menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
      </div>
      {menuOpen && <nav className="lp-mobile-nav" aria-label="Điều hướng di động" onClick={() => setMenuOpen(false)}>
        <a href="#tinh-nang">Tính năng</a><a href="#cach-hoat-dong">Cách hoạt động</a><Link to="/signin">Đăng nhập</Link><Link to="/signup">Tạo tài khoản</Link>
      </nav>}
    </header>
    <main>
      <section className="lp-hero">
        <div className="lp-container lp-hero-layout">
          <div className="lp-hero-copy">
            <div className="lp-eyebrow"><span className="lp-live-dot" /> Không gian ảnh & trò chuyện</div>
            <h1>Khoảnh khắc nhỏ.<br /><span>Kết nối thật.</span></h1>
            <p>Chia sẻ những gì đang diễn ra với bạn bè qua ảnh và tin nhắn riêng trên Fabae.</p>
            <div className="lp-hero-actions">
              <Link className="lp-button" to="/signup">Bắt đầu miễn phí <ArrowRight size={19} /></Link>
              <Link className="lp-button lp-button-outline" to="/signin">Đăng nhập</Link>
            </div>
            <a className="lp-explore" href="#tinh-nang"><ArrowDown size={15} /> Khám phá tính năng</a>
          </div>
          <ProductPreview />
        </div>
      </section>
      <section id="tinh-nang" className="lp-features lp-container">
        <div className="lp-section-heading"><span className="lp-kicker">Khám phá Fabae</span><h2>Mọi kết nối trong một nơi</h2></div>
        <div className="lp-feature-grid">{features.map(({ icon: Icon, title, text, tone }) => <article className="lp-feature-card" key={title}>
          <span className={`lp-feature-icon ${tone}`}><Icon size={23} /></span><h3>{title}</h3><p>{text}</p>
        </article>)}</div>
      </section>
      <section id="cach-hoat-dong" className="lp-start lp-container">
        <div><span className="lp-kicker">Cách hoạt động</span><h2>Bắt đầu chỉ với vài bước</h2>
          <p>Tạo tài khoản, kết bạn và gửi khoảnh khắc đầu tiên của bạn.</p></div>
        <Link className="lp-button" to="/signup">Tạo tài khoản <ArrowRight size={18} /></Link>
      </section>
    </main>
    <footer className="lp-footer"><div className="lp-container"><Link className="lp-brand" to="/"><img src="/logo.svg" alt="" />Fabae</Link>
      <nav aria-label="Liên kết pháp lý"><Link to="/terms">Điều khoản dịch vụ</Link><Link to="/privacy">Chính sách bảo mật</Link></nav>
    </div></footer>
  </div>;
}
