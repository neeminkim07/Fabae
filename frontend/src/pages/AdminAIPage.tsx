import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import AdminLayout from "@/components/admin/AdminLayout";
import { adminAIService, type AIMetrics, type AISettings } from "@/services/adminAIService";

const labels: Record<string, string> = { success: "Thành công", timeout: "Hết thời gian chờ", unavailable: "Gemini 503", quota: "Hết hạn mức", error: "Lỗi khác" };
const number = (value: number | string | null | undefined) => value == null ? "—" : Number(value).toLocaleString("vi-VN");

export default function AdminAIPage() {
  const [settings, setSettings] = useState<AISettings | null>(null);
  const [model, setModel] = useState("");
  const [metrics, setMetrics] = useState<AIMetrics | null>(null);
  const [days, setDays] = useState<7 | 30>(7);
  const [busy, setBusy] = useState(false);
  const [checkResult, setCheckResult] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const [config, stats] = await Promise.all([adminAIService.settings(), adminAIService.metrics(days)]);
      setSettings(config); setModel(config.model); setMetrics(stats);
    } catch { toast.error("Không tải được dữ liệu quản trị AI."); }
  }, [days]);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    setBusy(true);
    try { setSettings(await adminAIService.update(model)); toast.success("Đã lưu model."); setCheckResult(null); }
    catch { toast.error("Không lưu được model."); }
    finally { setBusy(false); }
  };
  const check = async () => {
    setBusy(true); setCheckResult(null);
    try {
      const result = await adminAIService.check();
      setCheckResult(`${result.ok ? "Kết nối thành công" : labels[result.outcome ?? "error"]} · ${number(result.durationMs)} ms`);
      setMetrics(await adminAIService.metrics(days));
    } catch { setCheckResult("Không kiểm tra được kết nối."); }
    finally { setBusy(false); }
  };
  const max = Math.max(1, ...(metrics?.daily.map((day) => day.total) ?? []));
  return <AdminLayout active="ai" title="Quản lý AI" subtitle="Cấu hình model Gemini và theo dõi hoạt động trợ lý Fabae.">
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <h2 className="text-lg font-semibold">Cấu hình Gemini</h2>
      <p className="text-sm text-muted-foreground">{settings?.configured ? "API key đã được cấu hình ở backend." : "API key chưa được cấu hình ở backend."}</p>
      <label className="block space-y-2 text-sm font-medium">Model đang dùng
        <select className="block w-full max-w-md rounded-lg border bg-background p-2.5" value={model} onChange={(e) => setModel(e.target.value)} disabled={!settings || busy}>
          {settings && [...new Set([settings.model, ...settings.models])].map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void save()} disabled={busy || !settings || model === settings.model}>Lưu model</Button>
        <Button variant="outline" onClick={() => void check()} disabled={busy || !settings?.configured}>Kiểm tra kết nối</Button>
      </div>
      {checkResult && <p role="status" className="text-sm">{checkResult}</p>}
    </section>
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Thống kê sử dụng</h2>
        <div className="flex gap-2">{([7, 30] as const).map((range) => <Button key={range} size="sm" variant={days === range ? "default" : "outline"} onClick={() => setDays(range)}>{range} ngày</Button>)}</div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[["Lượt gọi", metrics?.summary.total], ["Thành công", metrics?.summary.successes], ["Thất bại", metrics?.summary.failures], ["Thời gian trung bình (ms)", metrics?.summary.average_ms], ["Token đầu vào", metrics?.summary.input_tokens], ["Token đầu ra", metrics?.summary.output_tokens]].map(([label, value]) =>
          <div key={label} className="rounded-xl border p-3"><p className="text-sm text-muted-foreground">{label}</p><p className="text-xl font-semibold">{number(value)}</p></div>)}
      </div>
      <h3 className="font-medium">Lượt gọi theo ngày (UTC)</h3>
      <div className="space-y-2">{metrics?.daily.length ? metrics.daily.map((day) => <div key={day.day} className="flex items-center gap-3 text-xs"><span>{day.day}</span><div className="flex-1 rounded bg-muted"><div className="h-3 rounded bg-primary" style={{ width: `${day.total / max * 100}%` }} /></div><span>{day.total}</span></div>) : <p className="text-sm text-muted-foreground">Chưa có lượt gọi trong kỳ.</p>}</div>
    </section>
    <section className="space-y-3 rounded-2xl border bg-card p-5"><h2 className="text-lg font-semibold">Lỗi gần đây</h2>
      {metrics?.failures.length ? metrics.failures.map((item) => <div key={item.id} className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm"><span>{labels[item.outcome] ?? item.outcome} · {item.model}</span><span className="text-muted-foreground">{new Date(item.created_at).toLocaleString("vi-VN")}</span></div>) : <p className="text-sm text-muted-foreground">Không có lỗi trong kỳ.</p>}
    </section>
  </AdminLayout>;
}
