import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Bell, Bot, ChevronDown, ClipboardList, Keyboard, Layers, LayoutDashboard, Search, ShieldAlert, Store, UserRoundCog, X } from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import "./admin-workspace.css";

export type WorkspaceSection = "overview" | "users" | "reports" | "audit-logs" | "creator-products" | "ai";
const navigation = [
  { id: "overview", label: "Tổng quan", to: "/admin", icon: LayoutDashboard },
  { id: "ai", label: "AI", to: "/admin/ai", icon: Bot },
  { id: "users", label: "Tài khoản", to: "/admin/users", icon: UserRoundCog },
  { id: "creator-products", label: "Cửa hàng", to: "/admin/creator/products", icon: Store },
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
  return <div className="admin-workspace">
    <header className="aw-top">
      <Link to="/" className="aw-brand"><img src="/logo.svg" alt="" /> Fabae</Link>
      <div className="aw-top-links"><Link to="/creator"><Store size={15} /> Creator Store</Link><Link to="/">Về Fabae</Link></div>
      <div className="aw-profile"><Link to="/notifications" aria-label="Thông báo"><Bell size={17} /></Link>
        <Link to="/profile"><span>{(user?.displayName ?? "F").slice(0,1).toUpperCase()}</span>{user?.displayName ?? "Tài khoản"} <ChevronDown size={13} /></Link>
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
        {onSearch && active !== "creator-products" && <form className="aw-search" onSubmit={(e) => { e.preventDefault(); onSearch(search); }}>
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
