import api from "@/lib/axios";

export interface AISettings { model: string; models: string[]; configured: boolean; updatedAt: string | null }
export interface AIMetrics {
  days: number;
  summary: { total: number; successes: number; failures: number; average_ms: number | null; input_tokens: string | null; output_tokens: string | null };
  daily: { day: string; total: number }[];
  failures: { id: string; source: string; model: string; outcome: string; duration_ms: number; created_at: string }[];
}
export const adminAIService = {
  async settings() { return (await api.get<AISettings>("/admin/ai/settings")).data; },
  async update(model: string) { return (await api.patch<AISettings>("/admin/ai/settings", { model })).data; },
  async check() { return (await api.post<{ ok: boolean; outcome?: string; durationMs: number }>("/admin/ai/check")).data; },
  async metrics(days: 7 | 30) { return (await api.get<AIMetrics>("/admin/ai/metrics", { params: { days } })).data; },
};
