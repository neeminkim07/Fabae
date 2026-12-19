import { query } from "../libs/db.js";
import { askGemini } from "./geminiService.js";

export const modelChoices = () => [...new Set([
  process.env.GEMINI_MODEL || "gemini-3.8-flash",
  "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash",
])];

export const getAISettings = async () => {
  const result = await query("SELECT model, updated_at FROM ai_settings WHERE id=1");
  return { model: result.rows[0]?.model ?? process.env.GEMINI_MODEL ?? "gemini-3.8-flash", updatedAt: result.rows[0]?.updated_at ?? null,
    configured: Boolean(process.env.GEMINI_API_KEY), models: modelChoices() };
};

export const requestAI = async (prompt, source) => {
  const { model } = await getAISettings();
  const start = Date.now();
  let outcome = "success";
  let usage = {};
  try {
    return await askGemini(prompt, { model, onUsage: (value) => { usage = value; } });
  } catch (error) {
    outcome = error.name === "TimeoutError" ? "timeout" : error.status === 503 ? "unavailable" : error.status === 429 ? "quota" : "error";
    throw error;
  } finally {
    try {
      await query("INSERT INTO ai_usage(source,model,outcome,duration_ms,input_tokens,output_tokens) VALUES($1,$2,$3,$4,$5,$6)",
        [source, model, outcome, Date.now() - start, usage.input ?? null, usage.output ?? null]);
    } catch (error) {
      console.error("Không ghi được thống kê AI", error.code ?? error.name);
    }
  }
};
