import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router";
import { Activity, ClipboardList, Download, Eye, RefreshCw, Search, ShieldCheck, UserRound } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { AdminDetailPanel } from "@/components/admin/AdminWorkspace";
import { useAuthStore } from "@/stores/useAuthStore";
import { reportService, type AdminAuditLog } from "@/services/reportService";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const actionLabels: Record<AdminAuditLog["action"], string> = {
  report_resolved: "Đã xử lý báo cáo", report_dismissed: "Đã bỏ qua báo cáo", message_hidden: "Đã ẩn tin nhắn",
  account_locked: "Đã khóa tài khoản", account_unlocked: "Đã mở khóa tài khoản", account_created: "Đã tạo tài khoản",
  account_updated: "Đã cập nhật tài khoản", account_deleted: "Đã xóa tài khoản",
};

const AdminAuditLogsPage = () => {
  const { user } = useAuthStore();
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("all");
  const [selected, setSelected] = useState<AdminAuditLog | null>(null);

  const load = async () => {
    setLoading(true);
    try { setLogs(await reportService.listAuditLogs()); }
    catch (error) { console.error("Không tải được nhật ký quản trị", error); toast.error("Không tải được nhật ký kiểm duyệt."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("vi");
    return logs.filter((log) => (action === "all" || log.action === action) && (!needle || [log.reason, log.moderatorUsername, log.targetUsername ?? "", log.reportId ?? "", actionLabels[log.action]].join(" ").toLocaleLowerCase("vi").includes(needle)));
  }, [action, logs, query]);

  const exportCsv = () => {
    const rows = [["Thời gian", "Hành động", "Tài khoản liên quan", "Người thực hiện", "Lý do", "Mã báo cáo"], ...filtered.map((log) => [new Date(log.createdAt).toLocaleString("vi-VN"), actionLabels[log.action], log.targetUsername ? `@${log.targetUsername}` : "", `@${log.moderatorUsername}`, log.reason, log.reportId ?? ""])];
    const csv = "\uFEFF" + rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "nhat-ky-kiem-duyet.csv"; link.click(); URL.revokeObjectURL(url);
  };

  if (user?.role !== "admin") return <Navigate to="/" replace />;
  const todayCount = logs.filter((log) => new Date(log.createdAt).toDateString() === new Date().toDateString()).length;

  return <AdminLayout active="audit-logs" title="Nhật ký kiểm duyệt" subtitle="Theo dõi và tra cứu lịch sử thao tác kiểm duyệt của quản trị viên."
    headerRight={<div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Làm mới</Button><Button size="sm" onClick={exportCsv} disabled={!filtered.length}><Download className="size-4" /> Xuất dữ liệu</Button></div>}>
    <section className="grid gap-3 sm:grid-cols-3" aria-label="Tổng quan nhật ký">
      {[{ title: "Tổng thao tác", value: logs.length.toLocaleString("vi-VN"), icon: ClipboardList }, { title: "Hôm nay", value: todayCount.toLocaleString("vi-VN"), icon: Activity }, { title: "Quản trị viên hoạt động", value: new Set(logs.map((log) => log.moderatorUsername)).size.toLocaleString("vi-VN"), icon: ShieldCheck }].map(({ title, value, icon: Icon }) => <div key={title} className="rounded-2xl border border-border bg-card p-4 shadow-soft"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-accent text-primary"><Icon className="size-5" /></span><div><p className="text-xs text-muted-foreground">{title}</p><p className="text-xl font-bold tabular-nums">{loading ? "—" : value}</p></div></div></div>)}
    </section>
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft" aria-label="Danh sách nhật ký">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <label className="flex min-w-56 flex-1 items-center gap-2 rounded-xl border border-input px-3"><Search className="size-4 text-muted-foreground" /><input className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tài khoản, quản trị viên, lý do…" /></label>
        <select aria-label="Lọc theo hành động" className="h-10 rounded-xl border border-input bg-card px-3 text-sm" value={action} onChange={(event) => setAction(event.target.value)}><option value="all">Tất cả thao tác</option>{Object.entries(actionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
      </div>
      {loading ? <p role="status" className="p-8 text-center text-sm text-muted-foreground">Đang tải nhật ký…</p> : filtered.length === 0 ? <div className="p-10 text-center"><ClipboardList className="mx-auto mb-2 size-8 text-muted-foreground" /><p className="font-medium">{logs.length ? "Không tìm thấy thao tác phù hợp" : "Chưa có thao tác nào"}</p><p className="mt-1 text-sm text-muted-foreground">{logs.length ? "Thử đổi từ khóa hoặc bộ lọc." : "Các thao tác kiểm duyệt sẽ xuất hiện tại đây."}</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr><th className="px-4 py-3 font-medium">Thời gian</th><th className="px-4 py-3 font-medium">Hành động</th><th className="px-4 py-3 font-medium">Tài khoản liên quan</th><th className="px-4 py-3 font-medium">Người thực hiện</th><th className="px-4 py-3 font-medium">Lý do</th><th className="px-4 py-3 text-right font-medium">Chi tiết</th></tr></thead><tbody>{filtered.map((log) => <tr key={log._id} className="border-t border-border"><td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground"><time dateTime={log.createdAt}>{new Date(log.createdAt).toLocaleString("vi-VN")}</time></td><td className="px-4 py-3"><span className="inline-flex rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-primary">{actionLabels[log.action]}</span></td><td className="px-4 py-3 text-primary">{log.targetUsername ? `@${log.targetUsername}` : "—"}</td><td className="px-4 py-3">@{log.moderatorUsername}</td><td className="max-w-64 truncate px-4 py-3 text-muted-foreground" title={log.reason}>{log.reason}</td><td className="px-4 py-3 text-right"><Button size="sm" variant="outline" onClick={() => setSelected(log)}><Eye className="size-4" /> Xem</Button></td></tr>)}</tbody></table></div>}
      <div className="border-t border-border px-4 py-3 text-xs text-muted-foreground">Hiển thị {filtered.length} / {logs.length} bản ghi gần nhất</div>
    </section>
    {selected && <AdminDetailPanel title="Chi tiết nhật ký" onClose={() => setSelected(null)}><span className="w-fit rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-primary">{actionLabels[selected.action]}</span><dl><dt>Tài khoản bị tác động</dt><dd>{selected.targetUsername ? `@${selected.targetUsername}` : "Không có"}</dd><dt>Quản trị viên</dt><dd>@{selected.moderatorUsername}</dd><dt>Thời gian</dt><dd>{new Date(selected.createdAt).toLocaleString("vi-VN")}</dd><dt>Lý do</dt><dd className="whitespace-pre-wrap">{selected.reason}</dd><dt>Mã nhật ký</dt><dd>{selected._id}</dd><dt>Mã báo cáo</dt><dd>{selected.reportId ?? "—"}</dd></dl><div className="flex items-center gap-2 text-xs text-muted-foreground"><UserRound className="size-4" /> Ghi nhận trong hệ thống</div></AdminDetailPanel>}
  </AdminLayout>;
};

export default AdminAuditLogsPage;
