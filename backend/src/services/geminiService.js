export class GeminiNotConfiguredError extends Error {}

export const askGemini = async (prompt, { model = process.env.GEMINI_MODEL || "gemini-3.8-flash", onUsage } = {}) => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiNotConfiguredError("Trợ lý AI chưa được cấu hình");
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = new Error(data.error?.message || "Gemini hiện không thể trả lời");
    error.status = response.status;
    throw error;
  }
  const data = await response.json();
  onUsage?.({ input: data.usageMetadata?.promptTokenCount ?? null, output: data.usageMetadata?.candidatesTokenCount ?? null });
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
  if (!text) throw new Error("Gemini không trả về nội dung");
  return text;
};
