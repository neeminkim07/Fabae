import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { ClipboardList } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { useAuthStore } from "@/stores/useAuthStore";
import { reportService, type AdminAuditLog } from "@/services/reportService";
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
    <AdminLayout
      active="audit-logs"
      title="Nhật ký kiểm duyệt"
      subtitle="Tối đa 200 thao tác gần nhất của quản trị viên"
      maxWidthClass="max-w-5xl"
    >
      {loading && <p className="text-sm text-muted-foreground">Đang tải nhật ký…</p>}
      {!loading && logs.length === 0 && (
        <Card className="rounded-2xl border-border bg-card shadow-soft">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-accent text-primary">
              <ClipboardList className="size-6" />
            </div>
            <p className="text-sm font-medium text-foreground">Chưa có thao tác nào</p>
            <p className="text-xs text-muted-foreground">Các thao tác xử lý báo cáo hoặc tài khoản sẽ được ghi lại tại đây.</p>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-3">
        {logs.map((log) => (
          <Card key={log._id} className="rounded-2xl border-border bg-card shadow-soft">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{actionLabels[log.action]}</CardTitle>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                  <time dateTime={log.createdAt}>{new Date(log.createdAt).toLocaleString("vi-VN")}</time> · @{log.moderatorUsername}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {log.targetUsername && <p><strong className="font-medium text-foreground">Tài khoản liên quan:</strong> <span className="text-primary">@{log.targetUsername}</span></p>}
              {log.reportId && <p><strong className="font-medium text-foreground">Báo cáo:</strong> #{log.reportId}</p>}
              <p className="whitespace-pre-wrap break-words text-muted-foreground"><strong className="font-medium text-foreground">Lý do:</strong> {log.reason}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </AdminLayout>
  );
};

export default AdminAuditLogsPage;
