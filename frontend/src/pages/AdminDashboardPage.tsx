import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Activity, AlertTriangle, FileWarning, ShieldCheck, Users, UsersRound } from "lucide-react";
import { toast } from "sonner";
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
    { label: "Tổng tài khoản", value: stats.totalUsers, detail: `${stats.activeUsers} đang hoạt động`, icon: Users },
    { label: "Tài khoản đã khóa", value: stats.suspendedUsers, detail: "Đang bị tạm khóa", icon: ShieldCheck, tone: "text-destructive" },
    { label: "Báo cáo chờ xử lý", value: stats.openReports, detail: "Cần quản trị viên xem xét", icon: AlertTriangle, tone: "text-warning" },
    { label: "Tin nhắn bị báo cáo", value: stats.flaggedMessages, detail: "Trong hàng đợi đang mở", icon: FileWarning, tone: "text-info" },
    { label: "Người dùng bị báo cáo", value: stats.reportedUsers, detail: "Trong hàng đợi đang mở", icon: UsersRound },
    { label: "Story còn hiệu lực", value: stats.activeStories, detail: "Tự hết hạn sau thời gian quy định", icon: Activity },
  ];

  return (
    <main className="min-h-screen bg-background px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="flex flex-col gap-5 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Tổng quan quản trị</h1>
            <p className="text-sm text-muted-foreground">Xin chào @{user?.username}. Số liệu được lấy trực tiếp từ PostgreSQL.</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => void loadOverview()} disabled={loading}>{loading ? "Đang tải…" : "Làm mới số liệu"}</Button>
        </header>

        <nav aria-label="Điều hướng quản trị" className="flex flex-wrap gap-2">
          <Button size="sm" aria-current="page" asChild><Link to="/admin">Tổng quan</Link></Button>
          <Button size="sm" variant="outline" asChild><Link to="/admin/reports">Báo cáo</Link></Button>
          <Button size="sm" variant="outline" asChild><Link to="/admin/users">Tài khoản</Link></Button>
          <Button size="sm" variant="outline" asChild><Link to="/admin/audit-logs">Nhật ký kiểm duyệt</Link></Button>
          <Button size="sm" variant="ghost" asChild><Link to="/">Quay lại chat</Link></Button>
        </nav>

        {loading && <p role="status" className="text-sm text-muted-foreground">Đang tải số liệu…</p>}
        {!loading && !overview && <p role="alert" className="rounded-lg border p-4 text-sm">Chưa lấy được số liệu. Thử bấm “Làm mới”.</p>}

        <section aria-label="Thống kê hệ thống" className="grid overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-2 xl:grid-cols-3">
          {cards.map(({ label, value, detail, icon: Icon, tone }) => (
            <article key={label} className="flex min-w-0 items-start gap-3 border-b border-border p-4 sm:nth-[2n]:border-l xl:nth-[2n]:border-l-0 xl:nth-[3n+2]:border-l xl:nth-[3n]:border-l">
              <Icon aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${tone ?? "text-muted-foreground"}`} />
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{overview ? value.toLocaleString("vi-VN") : "—"}</p>
                <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
              </div>
            </article>
          ))}
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Việc cần chú ý</CardTitle>
            <CardDescription>Các báo cáo đang mở cần được xử lý và ghi lý do trong nhật ký.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">{!overview ? "Chưa có số liệu để hiển thị." : stats.openReports ? `${stats.openReports} báo cáo đang chờ.` : "Hiện không có báo cáo đang chờ."}</p>
            <Button asChild><Link to="/admin/reports">Mở hàng đợi báo cáo</Link></Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
};

export default AdminDashboardPage;
