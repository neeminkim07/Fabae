import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { useAuthStore } from "@/stores/useAuthStore";
import { reportService, type AdminAuditLog } from "@/services/reportService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

const actionLabels: Record<AdminAuditLog["action"], string> = {
  report_resolved: "Đã xử lý báo cáo",
  report_dismissed: "Đã bỏ qua báo cáo",
  message_hidden: "Đã ẩn tin nhắn",
  account_locked: "Đã khóa tài khoản",
  account_unlocked: "Đã mở khóa tài khoản",
  account_created: "Đã tạo tài khoản",
  account_updated: "Đã cập nhật tài khoản",
  account_deleted: "Đã xóa tài khoản",
};

const AdminAuditLogsPage = () => {
  const { user } = useAuthStore();
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    reportService.listAuditLogs()
      .then((items) => { if (active) setLogs(items); })
      .catch((error) => {
        console.error("Không tải được nhật ký quản trị", error);
        if (active) toast.error("Không tải được nhật ký kiểm duyệt.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (user?.role !== "admin") return <Navigate to="/" replace />;

  return (
    <main className="min-h-screen bg-background px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto flex max-w-4xl flex-col gap-5">
        <header className="border-b border-border pb-5">
          <div>
            <h1 className="text-2xl font-semibold">Nhật ký kiểm duyệt</h1>
            <p className="text-sm text-muted-foreground">Tối đa 200 thao tác gần nhất</p>
          </div>
        </header>

        <nav aria-label="Điều hướng quản trị" className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" asChild><Link to="/admin">Tổng quan</Link></Button>
          <Button size="sm" variant="outline" asChild><Link to="/admin/reports">Báo cáo</Link></Button>
          <Button size="sm" variant="outline" asChild><Link to="/admin/users">Tài khoản</Link></Button>
          <Button size="sm" aria-current="page" asChild><Link to="/admin/audit-logs">Nhật ký kiểm duyệt</Link></Button>
          <Button size="sm" variant="ghost" asChild><Link to="/">Quay lại chat</Link></Button>
        </nav>

        {loading && <p className="text-sm text-muted-foreground">Đang tải nhật ký…</p>}
        {!loading && logs.length === 0 && <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">Chưa có thao tác nào.</p>}
        <div className="grid gap-3">
          {logs.map((log) => (
            <Card key={log._id} className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{actionLabels[log.action]}</CardTitle>
                <p className="text-xs text-muted-foreground"><time dateTime={log.createdAt}>{new Date(log.createdAt).toLocaleString()}</time> · Admin @{log.moderatorUsername}</p>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                {log.targetUsername && <p><strong>Tài khoản liên quan:</strong> @{log.targetUsername}</p>}
                {log.reportId && <p><strong>Báo cáo:</strong> #{log.reportId}</p>}
                <p className="whitespace-pre-wrap break-words"><strong>Lý do:</strong> {log.reason}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
};

export default AdminAuditLogsPage;
