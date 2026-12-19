import { query } from "../libs/db.js";
import { getAISettings, modelChoices, requestAI } from "../services/aiUsageService.js";

export const readAISettings = async (_req, res) => res.json(await getAISettings());

export const updateAISettings = async (req, res) => {
  const { model } = req.body ?? {};
  if (!modelChoices().includes(model)) return res.status(400).json({ message: "Model không nằm trong danh sách lựa chọn" });
  await query(`INSERT INTO ai_settings(id,model) VALUES(1,$1)
    ON CONFLICT(id) DO UPDATE SET model=EXCLUDED.model, updated_at=NOW()`, [model]);
  return res.json(await getAISettings());
};

export const checkAI = async (_req, res) => {
  const start = Date.now();
  try {
    await requestAI("Reply with OK.", "check");
    return res.json({ ok: true, durationMs: Date.now() - start });
  } catch (error) {
    const outcome = error.name === "TimeoutError" ? "timeout" : error.status === 503 ? "unavailable" : error.status === 429 ? "quota" : "error";
    return res.json({ ok: false, outcome, durationMs: Date.now() - start });
  }
};

export const getAIMetrics = async (req, res) => {
  const days = req.query.days === "30" ? 30 : 7;
  const [summary, daily, failures] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE outcome='success')::int AS successes,
      COUNT(*) FILTER (WHERE outcome<>'success')::int AS failures, AVG(duration_ms)::int AS average_ms,
      SUM(input_tokens)::text AS input_tokens, SUM(output_tokens)::text AS output_tokens
      FROM ai_usage WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')`, [days]),
    query(`SELECT (created_at AT TIME ZONE 'UTC')::date::text AS day, COUNT(*)::int AS total
      FROM ai_usage WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')
      GROUP BY 1 ORDER BY 1`, [days]),
    query(`SELECT id, source, model, outcome, duration_ms, created_at FROM ai_usage
      WHERE outcome<>'success' AND created_at >= NOW() - ($1::int * INTERVAL '1 day')
      ORDER BY created_at DESC, id DESC LIMIT 30`, [days]),
  ]);
  return res.json({ days, summary: summary.rows[0], daily: daily.rows, failures: failures.rows });
};
