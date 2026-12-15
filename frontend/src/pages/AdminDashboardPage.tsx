import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Activity, AlertTriangle, ArrowRight, ClipboardList, FileWarning, RefreshCw, ShieldAlert, ShieldCheck, UserRoundCog, Users, UsersRound } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { reportService, type AdminOverview } from "@/services/reportService";
import { useAuthStore } from "@/stores/useAuthStore";

const emptyOverview: AdminOverview = {
  totalUsers: 0,
  activeUsers: 0,
  suspendedUsers: 0,
  openReports: 0,
  flaggedMessages: 0,
  reportedUsers: 0,
  activeStories: 0,
};

const AdminDashboardPage = () => {
  const { user } = useAuthStore();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      setOverview(await reportService.getAdminOverview());
    } catch (error) {
      console.error("Không tải được tổng quan quản trị", error);
      toast.error("Không tải được số liệu quản trị.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const stats = overview ?? emptyOverview;
  const cards = [
    { label: "Tổng tài khoản", value: stats.totalUsers, detail: `${stats.activeUsers} đang hoạt động`, icon: Users, badgeClass: "bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sm" },
    { label: "Tài khoản đã khóa", value: stats.suspendedUsers, detail: "Đang bị tạm khóa", icon: ShieldCheck, badgeClass: "bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-sm" },
    { label: "Báo cáo chờ xử lý", value: stats.openReports, detail: "Cần quản trị viên xem xét", icon: AlertTriangle, badgeClass: "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm" },
    { label: "Tin nhắn bị báo cáo", value: stats.flaggedMessages, detail: "Trong hàng đợi đang mở", icon: FileWarning, badgeClass: "bg-gradient-to-br from-cyan-400 to-teal-500 text-white shadow-sm" },
    { label: "Người dùng bị báo cáo", value: stats.reportedUsers, detail: "Trong hàng đợi đang mở", icon: UsersRound, badgeClass: "bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm" },
    { label: "Story còn hiệu lực", value: stats.activeStories, detail: "Tự hết hạn sau thời gian quy định", icon: Activity, badgeClass: "bg-gradient-to-br from-emerald-400 to-green-600 text-white shadow-sm" },
  ];

  const quickActions = [
    { label: "Quản lý tài khoản", description: "Tìm kiếm, thêm mới, nhập/xuất Excel", to: "/admin/users", icon: UserRoundCog, color: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
    { label: "Kiểm duyệt báo cáo", description: "Xem và xử lý các báo cáo đang mở", to: "/admin/reports", icon: ShieldAlert, color: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
    { label: "Nhật ký kiểm duyệt", description: "Theo dõi lịch sử thao tác quản trị", to: "/admin/audit-logs", icon: ClipboardList, color: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  ];

  return (
    <AdminLayout
      active="overview"
      title="Tổng quan quản trị"
      subtitle={`Xin chào @${user?.username ?? "admin"}. Số liệu được cập nhật trực tiếp từ PostgreSQL.`}
      headerRight={
        <Button size="sm" variant="outline" className="rounded-xl" onClick={() => void loadOverview()} disabled={loading}>
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Đang tải…" : "Làm mới số liệu"}
        </Button>
      }
    >
      {loading && <p role="status" className="text-sm text-muted-foreground">Đang tải số liệu…</p>}
      {!loading && !overview && <p role="alert" className="rounded-xl border border-border bg-card p-4 text-sm">Chưa lấy được số liệu. Thử bấm “Làm mới số liệu”.</p>}

      <section aria-label="Thống kê hệ thống" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, detail, icon: Icon, badgeClass }) => (
          <Card key={label} className="rounded-2xl border-border bg-card shadow-soft transition-smooth hover:border-primary/30">
            <CardContent className="flex items-start justify-between gap-4 p-5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted-foreground">{label}</p>
                <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums text-foreground">
                  {overview ? value.toLocaleString("vi-VN") : "—"}
                </p>
                <p className="mt-1.5 text-xs text-muted-foreground">{detail}</p>
              </div>
              <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}>
                <Icon aria-hidden="true" className="size-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card className="rounded-2xl border-border bg-card shadow-soft">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Việc cần chú ý</CardTitle>
          <CardDescription>Các báo cáo đang mở cần được xử lý và ghi lý do trong nhật ký kiểm duyệt.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm">
            <span className={`size-2.5 rounded-full ${stats.openReports > 0 ? "bg-amber-500" : "bg-emerald-500"}`} />
            <span>
              {!overview ? "Chưa có số liệu để hiển thị." : stats.openReports ? `${stats.openReports} báo cáo đang chờ xử lý.` : "Hiện không có báo cáo đang chờ."}
            </span>
          </div>
          <Button className="rounded-xl bg-gradient-chat text-white shadow-bubble hover:opacity-95" asChild>
            <Link to="/admin/reports">
              Mở hàng đợi báo cáo
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      <section aria-label="Lối tắt thao tác nhanh" className="grid gap-4 md:grid-cols-3">
        {quickActions.map(({ label, description, to, icon: Icon, color }) => (
          <Link
            key={to}
            to={to}
            className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-soft transition-all hover:border-primary/40 hover:-translate-y-0.5"
          >
            <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
              <Icon className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground group-hover:text-primary">{label}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{description}</p>
            </div>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </section>
    </AdminLayout>
  );
};

export default AdminDashboardPage;
