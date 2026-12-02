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
    { label: "Tài khoản đã khóa", value: stats.suspendedUsers, detail: "Đang bị tạm khóa", icon: ShieldCheck },
    { label: "Báo cáo chờ xử lý", value: stats.openReports, detail: "Cần quản trị viên xem xét", icon: AlertTriangle },
    { label: "Tin nhắn bị báo cáo", value: stats.flaggedMessages, detail: "Trong hàng đợi đang mở", icon: FileWarning },
    { label: "Người dùng bị báo cáo", value: stats.reportedUsers, detail: "Trong hàng đợi đang mở", icon: UsersRound },
    { label: "Story còn hiệu lực", value: stats.activeStories, detail: "Tự hết hạn sau thời gian quy định", icon: Activity },
  ];

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Tổng quan quản trị</h1>
            <p className="text-sm text-muted-foreground">Xin chào @{user?.username}. Số liệu được lấy trực tiếp từ PostgreSQL.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void loadOverview()} disabled={loading}>{loading ? "Đang tải…" : "Làm mới"}</Button>
            <Button variant="outline" asChild><Link to="/admin/reports">Kiểm duyệt báo cáo</Link></Button>
            <Button variant="outline" asChild><Link to="/admin/users">Quản lý tài khoản</Link></Button>
            <Button variant="outline" asChild><Link to="/admin/audit-logs">Nhật ký kiểm duyệt</Link></Button>
            <Button variant="outline" asChild><Link to="/">Quay lại chat</Link></Button>
          </div>
        </header>

        {loading && <p role="status" className="text-sm text-muted-foreground">Đang tải số liệu…</p>}
        {!loading && !overview && <p role="alert" className="rounded-lg border p-4 text-sm">Chưa lấy được số liệu. Thử bấm “Làm mới”.</p>}

        <section aria-label="Thống kê hệ thống" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map(({ label, value, detail, icon: Icon }) => (
            <Card key={label}>
              <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
                <div className="space-y-1">
                  <CardDescription>{label}</CardDescription>
                  <CardTitle className="text-3xl">{overview ? value.toLocaleString("vi-VN") : "—"}</CardTitle>
                </div>
                <Icon aria-hidden="true" className="size-5 text-muted-foreground" />
              </CardHeader>
              <CardContent><p className="text-xs text-muted-foreground">{detail}</p></CardContent>
            </Card>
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
