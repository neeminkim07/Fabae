import { query, withTransaction } from "../libs/db.js";
import { askGemini } from "../services/geminiService.js";
import { createAndUpdateMessage, createAIMessage, emitNewMessage } from "../utils/messageHelper.js";
import { io } from "../socket/index.js";

const mapPrivate = (row) => ({ _id: String(row.id), role: row.role, content: row.content, createdAt: row.created_at });

export const getPrivateAIMessages = async (req, res) => {
  const result = await query("SELECT * FROM ai_private_messages WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 200", [req.user._id]);
  return res.json({ messages: result.rows.reverse().map(mapPrivate), configured: Boolean(process.env.GEMINI_API_KEY) });
};

export const clearPrivateAIMessages = async (req, res) => {
  await query("DELETE FROM ai_private_messages WHERE user_id=$1", [req.user._id]);
  return res.json({ deleted: true });
};

export const sendPrivateAIMessage = async (req, res) => {
  const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";
  if (!content || content.length > 4000) return res.status(400).json({ message: "Câu hỏi cần có nội dung và tối đa 4.000 ký tự" });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ code: "AI_NOT_CONFIGURED", message: "Trợ lý AI chưa được cấu hình" });
  try {
    const answer = await askGemini(content);
    const inserted = await withTransaction(async (client) => {
      const userMessage = await client.query("INSERT INTO ai_private_messages(user_id,role,content) VALUES($1,'user',$2) RETURNING *", [req.user._id, content]);
      const assistantMessage = await client.query("INSERT INTO ai_private_messages(user_id,role,content) VALUES($1,'assistant',$2) RETURNING *", [req.user._id, answer]);
      return [mapPrivate(userMessage.rows[0]), mapPrivate(assistantMessage.rows[0])];
    });
    return res.json({ messages: inserted });
  } catch (error) {
    console.error("Gemini private chat failed", error.status ?? error.name);
    return res.status(error.name === "TimeoutError" ? 504 : 502).json({ message: "Trợ lý AI hiện không thể trả lời. Hãy thử lại." });
  }
};

export const askAIInGroup = async (req, res) => {
  const { conversationId } = req.params;
  const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
  if (!/^\d{1,19}$/.test(conversationId) || BigInt(conversationId) <= 0n) return res.status(400).json({ message: "ID cuộc trò chuyện không hợp lệ" });
  if (!prompt || prompt.length > 4000) return res.status(400).json({ message: "Câu hỏi sau @ai cần có nội dung và tối đa 4.000 ký tự" });
  const membership = await query("SELECT c.type FROM conversations c JOIN conversation_participants p ON p.conversation_id=c.id WHERE c.id=$1 AND p.user_id=$2", [conversationId, req.user._id]);
  if (!membership.rowCount || membership.rows[0].type !== "group") return res.status(404).json({ message: "Không tìm thấy nhóm chat" });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ code: "AI_NOT_CONFIGURED", message: "Trợ lý AI chưa được cấu hình" });
  const question = await createAndUpdateMessage({ conversationId, senderId: req.user._id, content: prompt });
  emitNewMessage(io, question.message, question.conversation);
  try {
    const answer = await askGemini(prompt);
    const reply = await createAIMessage(conversationId, answer);
    emitNewMessage(io, reply.message, reply.conversation);
    return res.json({ question: question.message, message: reply.message });
  } catch (error) {
    console.error("Gemini group chat failed", error.status ?? error.name);
    return res.status(error.name === "TimeoutError" ? 504 : 502).json({ code: "AI_REPLY_FAILED", message: "Câu hỏi đã gửi vào nhóm, nhưng Fabae AI chưa thể trả lời." });
  }
};
