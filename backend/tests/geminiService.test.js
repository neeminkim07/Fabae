import test from "node:test";
import assert from "node:assert/strict";
import { askGemini, GeminiNotConfiguredError } from "../src/services/geminiService.js";

test("askGemini refuses to call the API without a server key", async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(askGemini("hi"), GeminiNotConfiguredError);
  } finally {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
  }
});

test("askGemini sends only the supplied prompt and parses the response", async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  const oldModel = process.env.GEMINI_MODEL;
  const oldFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "test-model";
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: "  Xin chào!  " }] } }] }) };
  };
  try {
    assert.equal(await askGemini("chỉ câu hỏi này"), "Xin chào!");
    assert.equal(request.url, "https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent");
    assert.equal(request.options.headers["x-goog-api-key"], "test-key");
    assert.deepEqual(JSON.parse(request.options.body), { contents: [{ role: "user", parts: [{ text: "chỉ câu hỏi này" }] }] });
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = oldModel;
  }
});
