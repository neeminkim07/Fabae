import type { ReactNode } from "react";
import { Link } from "react-router";
import { ArrowLeft, ClipboardList, LayoutDashboard, Moon, ShieldAlert, Sun, UserRoundCog } from "lucide-react";
import ChatThemePicker from "@/components/chat/ChatThemePicker";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useThemeStore } from "@/stores/useThemeStore";
import { cn } from "@/lib/utils";

type AdminSection = "overview" | "reports" | "users" | "audit-logs";

interface AdminLayoutProps {
  active: AdminSection;
  title: string;
  subtitle: string;
  headerRight?: ReactNode;
  maxWidthClass?: string;
  children: ReactNode;
}

const navItems: { id: AdminSection; label: string; to: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Tổng quan", to: "/admin", icon: LayoutDashboard },
  { id: "reports", label: "Báo cáo", to: "/admin/reports", icon: ShieldAlert },
  { id: "users", label: "Tài khoản", to: "/admin/users", icon: UserRoundCog },
  { id: "audit-logs", label: "Nhật ký kiểm duyệt", to: "/admin/audit-logs", icon: ClipboardList },
];

export default function AdminLayout({
  active,
  title,
  subtitle,
  headerRight,
  maxWidthClass = "max-w-6xl",
  children,
}: AdminLayoutProps) {
  const { isDark, toggleTheme } = useThemeStore();

  return (
    <main className="min-h-screen bg-background px-4 py-6 md:px-8 md:py-8">
      <div className={cn("mx-auto flex flex-col gap-6", maxWidthClass)}>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-soft">
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="" className="size-7" />
            <div className="flex items-center gap-2 text-sm">
              <span className="font-bold tracking-tight text-foreground">Fabae</span>
              <span className="text-muted-foreground">/</span>
              <span className="font-medium text-muted-foreground">Không gian quản trị</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <ChatThemePicker compact />
            <div role="group" aria-label="Giao diện" className="flex items-center gap-1.5 rounded-full border border-border bg-background/80 px-2.5 py-1">
              <Sun className={`size-3.5 transition-colors ${!isDark ? "text-amber-500" : "text-muted-foreground"}`} aria-hidden="true" />
              <Switch aria-label="Chuyển giao diện sáng hoặc tối" checked={isDark} onCheckedChange={toggleTheme} />
              <Moon className={`size-3.5 transition-colors ${isDark ? "text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
            </div>
            <Button size="sm" variant="outline" className="rounded-xl" asChild>
              <Link to="/">
                <ArrowLeft className="size-4" />
                Quay lại chat
              </Link>
            </Button>
          </div>
        </div>

        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {headerRight}
        </header>

        <nav aria-label="Điều hướng quản trị" className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-card p-1.5 shadow-soft">
          {navItems.map(({ id, label, to, icon: Icon }) => {
            const isActive = active === id;
            return (
              <Button
                key={id}
                size="sm"
                variant={isActive ? "default" : "ghost"}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "rounded-xl font-semibold",
                  isActive
                    ? "bg-gradient-chat text-white shadow-bubble hover:opacity-95"
                    : "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
                )}
                asChild
              >
                <Link to={to}>
                  <Icon className="size-4" />
                  {label}
                </Link>
              </Button>
            );
          })}
        </nav>

        {children}
      </div>
    </main>
  );
}
