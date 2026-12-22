import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { Activity, Search, ShieldAlert, ShieldCheck, UsersRound } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { useAuthStore } from "@/stores/useAuthStore";
import { reportService, type ModerationReport, type ReportStatus } from "@/services/reportService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

const reasonLabels: Record<string, string> = {
  spam: "Spam",
  harassment: "Quấy rối",
  inappropriate: "Nội dung không phù hợp",
  impersonation: "Mạo danh",
  other: "Khác",
};

const statusLabels: Record<ReportStatus, string> = {
  open: "Đang chờ",
  resolved: "Đã xử lý",
  dismissed: "Đã bỏ qua",
  all: "Tất cả",
};

const AdminReportsPage = () => {
  const { user } = useAuthStore();
  const [status, setStatus] = useState<ReportStatus>("open");
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyReportId, setBusyReportId] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    | { type: "review"; report: ModerationReport; decision: "resolved" | "dismissed"; action: "resolve" | "dismiss" | "hide_message" }
    | { type: "suspension"; report: ModerationReport; suspended: boolean }
    | null
  >(null);
  const [actionReason, setActionReason] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    reportService.listAdminReports(status)
      .then((items) => { if (active) setReports(items); })
      .catch((error) => {
        console.error("Không tải được hàng đợi báo cáo", error);
        if (active) toast.error("Không tải được báo cáo.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [status]);

  if (user?.role !== "admin") return <Navigate to="/" replace />;

  const filteredReports = reports.filter((report) => !query.trim() || [report._id, report.reporterUsername, report.targetUsername ?? "", report.targetDisplayName ?? "", report.messageSenderUsername ?? "", report.details, report.targetMessageContent ?? ""].join(" ").toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi")));

  const review = async (
    report: ModerationReport,
    decision: "resolved" | "dismissed",
    reason: string,
    action: "resolve" | "dismiss" | "hide_message" = decision === "dismissed" ? "dismiss" : "resolve",
  ) => {
    if (!reason.trim() || reason.trim().length > 1000) {
      toast.error("Lý do phải có từ 1 đến 1.000 ký tự.");
      return;
    }
    setBusyReportId(report._id);
    try {
      await reportService.reviewAdminReport(report._id, decision, reason.trim(), action);
      setReports((current) => current.filter((item) => item._id !== report._id));
      toast.success(decision === "resolved" ? "Đã xử lý báo cáo." : "Đã bỏ qua báo cáo.");
      setPendingAction(null);
      setActionReason("");
    } catch (error) {
      console.error("Không xử lý được báo cáo", error);
      toast.error("Không xử lý được báo cáo. Hãy tải lại danh sách.");
    } finally {
      setBusyReportId(null);
    }
  };

  const toggleUserSuspension = async (report: ModerationReport, reason: string) => {
    if (!report.targetUserId) return;
    const suspended = !report.targetIsSuspended;
    if (!reason.trim() || reason.trim().length > 1000) {
      toast.error("Lý do phải có từ 1 đến 1.000 ký tự.");
      return;
    }
    setBusyUserId(report.targetUserId);
    try {
      await reportService.setUserSuspension(report.targetUserId, suspended, reason.trim());
      setReports((current) => current.map((item) => item.targetUserId === report.targetUserId
        ? { ...item, targetIsSuspended: suspended }
        : item));
      toast.success(suspended ? "Đã khóa tài khoản và thu hồi các phiên đang đăng nhập." : "Đã mở khóa tài khoản.");
      setPendingAction(null);
      setActionReason("");
    } catch (error) {
      console.error("Không đổi được trạng thái tài khoản", error);
      toast.error("Không đổi được trạng thái tài khoản.");
    } finally {
      setBusyUserId(null);
    }
  };

  const openActionDialog = (action: NonNullable<typeof pendingAction>) => {
    setPendingAction(action);
    setActionReason("");
  };

  const submitAction = async () => {
    if (!pendingAction) return;
    if (pendingAction.type === "review") {
      await review(pendingAction.report, pendingAction.decision, actionReason, pendingAction.action);
    } else {
      await toggleUserSuspension(pendingAction.report, actionReason);
    }
  };

  return (
    <AdminLayout
      active="reports"
      title="Kiểm duyệt báo cáo"
      subtitle={`Đăng nhập quản trị: @${user.username}`}
      maxWidthClass="max-w-5xl"
      headerRight={
        <label className="flex items-center gap-2.5 text-sm font-medium">
          <span className="text-muted-foreground">Trạng thái</span>
          <select className="h-9 min-w-40 rounded-xl border border-input bg-card px-3 text-sm font-normal outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50" value={status} onChange={(event) => setStatus(event.target.value as ReportStatus)}>
            <option value="open">Đang chờ</option>
            <option value="resolved">Đã xử lý</option>
            <option value="dismissed">Đã bỏ qua</option>
            <option value="all">Tất cả</option>
          </select>
        </label>
      }
    >
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Tổng quan báo cáo">
        {[{ label: "Tổng trong bộ lọc", value: reports.length, icon: Activity }, { label: "Đang chờ", value: reports.filter((item) => item.status === "open").length, icon: ShieldAlert }, { label: "Đã xử lý hoặc bỏ qua", value: reports.filter((item) => item.status !== "open").length, icon: UsersRound }].map(({ label, value, icon: Icon }) => <div key={label} className="rounded-2xl border border-border bg-card p-4 shadow-soft"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-accent text-primary"><Icon className="size-5" /></span><div><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-bold tabular-nums">{loading ? "—" : value.toLocaleString("vi-VN")}</p></div></div></div>)}
      </section>
      <label className="flex items-center gap-2 rounded-xl border border-input bg-card px-3 shadow-soft"><Search className="size-4 text-muted-foreground" /><input className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm mã báo cáo, tài khoản, nội dung…" /></label>
      {loading && <p className="text-sm text-muted-foreground">Đang tải báo cáo…</p>}
      {!loading && filteredReports.length === 0 && (
        <Card className="rounded-2xl border-border bg-card shadow-soft">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-accent text-primary">
              <ShieldCheck className="size-6" />
            </div>
            <p className="text-sm font-medium text-foreground">{reports.length ? "Không tìm thấy báo cáo phù hợp" : "Không có báo cáo ở trạng thái này"}</p>
            <p className="text-xs text-muted-foreground">{reports.length ? "Thử đổi từ khóa tìm kiếm." : "Hàng đợi kiểm duyệt hiện đang sạch sẽ."}</p>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-3">
          {filteredReports.map((report) => (
            <Card key={report._id} className="shadow-none">
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div className="space-y-1">
                  <CardTitle>{report.targetType === "message" ? "Báo cáo tin nhắn" : "Báo cáo người dùng"}</CardTitle>
                  <p className="text-xs text-muted-foreground">#{report._id} · {new Date(report.createdAt).toLocaleString()}</p>
                </div>
                <Badge variant="outline" className={report.status === "open" ? "border-warning/40 bg-warning/10 text-warning" : report.status === "resolved" ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}>{statusLabels[report.status]}</Badge>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p><strong>Người báo cáo:</strong> {report.reporterUsername}</p>
                <p><strong>Lý do:</strong> {reasonLabels[report.reason] ?? report.reason}</p>
                {report.targetType === "user" ? (
                  <div className="rounded-md bg-muted p-3">
                    <p><strong>Người bị báo cáo:</strong> {report.targetDisplayName} (@{report.targetUsername})</p>
                    <p className="mt-1 text-xs text-muted-foreground">Trạng thái: {report.targetIsSuspended ? "Đã khóa" : "Đang hoạt động"}</p>
                    <Button className="mt-2" size="sm" variant={report.targetIsSuspended ? "outline" : "destructive"} disabled={busyUserId === report.targetUserId} onClick={() => openActionDialog({ type: "suspension", report, suspended: !report.targetIsSuspended })}>
                      {report.targetIsSuspended ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-md bg-muted p-3">
                    <p className="text-xs text-muted-foreground">Tin nhắn của @{report.messageSenderUsername}</p>
                    <p className="mt-1 whitespace-pre-wrap break-words">{report.targetMessageContent || (report.targetHasImage ? "Tin nhắn có ảnh đính kèm" : "Nội dung tin nhắn không còn")}</p>
                  </div>
                )}
                {report.details && <p className="whitespace-pre-wrap break-words"><strong>Mô tả:</strong> {report.details}</p>}
                {report.status === "open" && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button size="sm" disabled={busyReportId === report._id} onClick={() => openActionDialog({ type: "review", report, decision: "resolved", action: "resolve" })}>Đánh dấu đã xử lý</Button>
                    {report.targetType === "message" && <Button size="sm" variant="destructive" disabled={busyReportId === report._id} onClick={() => openActionDialog({ type: "review", report, decision: "resolved", action: "hide_message" })}>Ẩn tin nhắn</Button>}
                    <Button size="sm" variant="outline" disabled={busyReportId === report._id} onClick={() => openActionDialog({ type: "review", report, decision: "dismissed", action: "dismiss" })}>Bỏ qua</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      <Dialog open={Boolean(pendingAction)} onOpenChange={(open) => {
        if (!open && !busyReportId && !busyUserId) setPendingAction(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingAction?.type === "suspension"
                ? pendingAction.suspended ? "Khóa tài khoản" : "Mở khóa tài khoản"
                : pendingAction?.action === "hide_message" ? "Ẩn tin nhắn" : pendingAction?.decision === "dismissed" ? "Bỏ qua báo cáo" : "Đánh dấu đã xử lý"}
            </DialogTitle>
            <DialogDescription>Lý do sẽ được lưu trong nhật ký kiểm duyệt. Nhập tối đa 1.000 ký tự.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submitAction(); }}>
            <Textarea autoFocus required maxLength={1000} value={actionReason} onChange={(event) => setActionReason(event.target.value)} placeholder="Nhập lý do xử lý" />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={Boolean(busyReportId || busyUserId)} onClick={() => setPendingAction(null)}>Hủy</Button>
              <Button type="submit" variant={(pendingAction?.type === "review" && pendingAction.action === "hide_message") || (pendingAction?.type === "suspension" && pendingAction.suspended) ? "destructive" : "default"} disabled={Boolean(busyReportId || busyUserId) || !actionReason.trim()}>
                {busyReportId || busyUserId ? "Đang lưu…" : "Xác nhận"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminReportsPage;
