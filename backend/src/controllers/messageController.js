import { query } from "../libs/db.js";
import { createDirectConversation } from "../services/conversationService.js";
import { createAndUpdateMessage, emitNewMessage } from "../utils/messageHelper.js";
import { io } from "../socket/index.js";

export const sendDirectMessage = async (req, res) => {
  try {
    const { recipientId, content, conversationId, imgUrl } = req.body;
    const senderId = req.user._id;
    if (!content?.trim() && !imgUrl) return res.status(400).json({ message: "Tin nhắn cần có nội dung hoặc hình ảnh" });

    let activeConversationId = conversationId;
    if (activeConversationId) {
      const result = await query(
        `SELECT c.type, COUNT(p.user_id)::int AS total,
           COUNT(*) FILTER (WHERE p.user_id = ANY($2::bigint[]))::int AS matching
         FROM conversations c LEFT JOIN conversation_participants p ON p.conversation_id = c.id
         WHERE c.id = $1 GROUP BY c.id`,
        [activeConversationId, [senderId, String(recipientId)]],
      );
      const row = result.rows[0];
      if (!row || row.type !== "direct" || row.total !== 2 || row.matching !== 2) {
        return res.status(403).json({ message: "Bạn không thuộc cuộc trò chuyện này" });
      }
    } else {
      activeConversationId = await createDirectConversation(senderId, String(recipientId));
    }

    const result = await createAndUpdateMessage({
      conversationId: activeConversationId,
      senderId,
      content: content?.trim() || null,
      imgUrl: imgUrl ?? null,
    });
    emitNewMessage(io, result.message, result.conversation);
    return res.status(201).json({ message: result.message });
  } catch (error) {
    console.error("Lỗi khi gửi tin nhắn trực tiếp:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const sendGroupMessage = async (req, res) => {
  try {
    const { content, imgUrl } = req.body;
    if (!content?.trim() && !imgUrl) return res.status(400).json({ message: "Tin nhắn cần có nội dung hoặc hình ảnh" });

    const result = await createAndUpdateMessage({
      conversationId: req.conversation._id,
      senderId: req.user._id,
      content: content?.trim() || null,
      imgUrl: imgUrl ?? null,
    });
    emitNewMessage(io, result.message, result.conversation);
    return res.status(201).json({ message: result.message });
  } catch (error) {
    console.error("Lỗi khi gửi tin nhắn nhóm", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
