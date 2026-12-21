import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Bell, Bot, ChevronDown, ClipboardList, Keyboard, Layers, LayoutDashboard, Palette, Search, ShieldAlert, UserRoundCog, X } from "lucide-react";
import UserAvatar from "@/components/chat/UserAvatar";
import { useAuthStore } from "@/stores/useAuthStore";
import "./admin-workspace.css";

export type WorkspaceSection = "overview" | "users" | "themes" | "reports" | "audit-logs" | "ai";
const navigation = [
  { id: "overview", label: "Tổng quan", to: "/admin", icon: LayoutDashboard },
  { id: "ai", label: "AI", to: "/admin/ai", icon: Bot },
  { id: "users", label: "Tài khoản", to: "/admin/users", icon: UserRoundCog },
  { id: "themes", label: "Cửa hàng giao diện", to: "/admin/themes", icon: Palette },
  { id: "reports", label: "Báo cáo", to: "/admin/reports", icon: ShieldAlert },
  { id: "audit-logs", label: "Nhật ký", to: "/admin/audit-logs", icon: ClipboardList },
] as const;

export function AdminWorkspace({ active, title, subtitle, children, headerRight, onSearch }: {
  active: WorkspaceSection; title: string; subtitle: string; children: ReactNode; headerRight?: ReactNode; onSearch?: (value: string) => void;
}) {
  const user = useAuthStore((s) => s.user);
  const [search,setSearch] = useState("");
  const [showKeys,setShowKeys] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.altKey) && e.key === "k" && onSearch) {
        e.preventDefault(); (input.current ?? document.getElementById("creator-product-search"))?.focus();
      }
    };
    window.addEventListener("keydown",key); return () => window.removeEventListener("keydown",key);
  }, [onSearch]);
  return <div className="home-dashboard app-site-shell admin-workspace">
    <header className="home-header app-global-header aw-top">
      <Link to="/" className="home-brand aw-brand"><img src="/logo.svg" alt="" />Fabae</Link>
      <div className="home-controls aw-top-links"><Link className="home-control" to="/themes"><Palette size={17} /> Cửa hàng giao diện</Link><span className="home-divider" /><Link className="home-control" to="/">Về Fabae</Link></div>
      <div className="home-account aw-profile"><Link className="home-icon-button" to="/notifications" aria-label="Thông báo"><Bell size={18} /></Link>
        <Link className="home-user-button" to="/profile"><UserAvatar type="chat" name={user?.displayName ?? "Tài khoản"} avatarUrl={user?.avatarUrl} />{user?.displayName ?? "Tài khoản"} <ChevronDown size={13} /></Link>
      </div>
    </header>
    <div className="aw-body">
      <aside className="aw-sidebar"><p>Quản lý</p><nav aria-label="Điều hướng quản trị">
        {navigation.map(({ id,label,to,icon:Icon }) => <Link key={id} to={to} aria-current={active === id ? "page" : undefined} className={active === id ? "aw-active" : ""}><Icon size={16} /> <span>{label}</span></Link>)}
      </nav><Link to="/" className="aw-sidebar-footer"><Layers size={18} /><span>Fabae Admin<small>v1.0.0</small></span></Link></aside>
      <main className="aw-main">
        <div className="aw-crumb"><Link to="/admin">Quản lý</Link><span>/</span>{title}</div>
        <div className="aw-heading"><div><h1>{title}</h1><p>{subtitle}</p></div>
          {(onSearch || active === "users") && <button className="aw-key-toggle" onClick={() => setShowKeys((v) => !v)}><Keyboard size={15} /> Phím tắt</button>}
          {headerRight}</div>
        {showKeys && <div className="aw-keys"><strong>Phím tắt</strong><span>Ctrl+K tìm kiếm</span><span>Alt+N thêm mới</span><span>Alt+E sửa</span><span>Alt+D xóa</span><button onClick={() => setShowKeys(false)} aria-label="Đóng"><X size={14} /></button></div>}
        {onSearch && <form className="aw-search" onSubmit={(e) => { e.preventDefault(); onSearch(search); }}>
          <Search size={16} /><input ref={input} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm kiếm nhanh…" /><kbd>Ctrl + K</kbd>
        </form>}
        {children}
      </main>
    </div>
  </div>;
}

export function AdminDetailPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <aside className="aw-detail"><div className="aw-detail-heading"><strong>{title}</strong><button onClick={onClose} aria-label="Đóng chi tiết"><X size={16} /></button></div>{children}</aside>;
}
