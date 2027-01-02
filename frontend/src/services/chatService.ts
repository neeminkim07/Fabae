import api from "@/lib/axios";
import type { ConversationMediaImage, ConversationResponse, Message, MessageSearchResult } from "@/types/chat";

interface FetchMessageProps {
  messages: Message[];
  cursor?: string;
}

const pageLimit = 50;

export const chatService = {
  async askAIInConversation(conversationId: string, prompt: string): Promise<{ message: Message }> {
    const res = await api.post(`/ai/conversations/${conversationId}/ask`, { prompt });
    return res.data;
  },
  async processMessageImage(
    file: File,
    operation: string,
    brightness = 0,
    contrast = 1,
    cropRect?: { x: number; y: number; width: number; height: number },
    strokes?: Array<{
      points: Array<{ x: number; y: number }>;
      color: string;
      widthRatio: number;
      mode: "pen" | "eraser" | "blur" | "blur_eraser";
    }>,
    textOverlay?: {
      text: string;
      color: string;
      x: number;
      y: number;
      sizeRatio: number;
    },
    emojiOverlay?: {
      emoji: string;
      x: number;
      y: number;
      sizeRatio: number;
    },
    saturation = 1,
  ): Promise<Blob> {
    const formData = new FormData();
    formData.append("image", file);
    formData.append("operation", operation);
    formData.append("brightness", String(brightness));
    formData.append("contrast", String(contrast));
    formData.append("saturation", String(saturation));
    if (cropRect) {
      formData.append("cropX", String(cropRect.x));
      formData.append("cropY", String(cropRect.y));
      formData.append("cropWidth", String(cropRect.width));
      formData.append("cropHeight", String(cropRect.height));
    }
    if (strokes?.length) formData.append("strokes", JSON.stringify(strokes));
    if (textOverlay) formData.append("textOverlay", JSON.stringify(textOverlay));
    if (emojiOverlay) formData.append("emojiOverlay", JSON.stringify(emojiOverlay));
    const res = await api.post("/messages/process-image", formData, {
      responseType: "blob",
    });
    return res.data;
  },

  async uploadMessageImage(file: File, conversationId: string): Promise<string> {
    const formData = new FormData();
    formData.append("image", file);
    formData.append("conversationId", conversationId);
    const res = await api.post("/messages/upload-image", formData);
    return res.data.imgUrl;
  },

  async fetchMessageImage(source: string): Promise<Blob> {
    const match = source.match(/^\/(?:api\/messages\/images|uploads)\/([\da-f-]{36}\.(?:jpg|png|webp|gif))$/i);
    if (!match) throw new Error("Đường dẫn ảnh tin nhắn không hợp lệ");
    const res = await api.get(`/messages/images/${match[1]}`, { responseType: "blob" });
    return res.data;
  },

  async fetchConversations(): Promise<ConversationResponse> {
    const res = await api.get("/conversations");
    return res.data;
  },

  async setConversationPinned(conversationId: string, isPinned: boolean) {
    const res = await api.patch(`/conversations/${conversationId}/pin`, { isPinned });
    return res.data as { conversationId: string; isPinned: boolean };
  },

  async fetchMessages(id: string, cursor?: string): Promise<FetchMessageProps> {
    const res = await api.get(
      `/conversations/${id}/messages?limit=${pageLimit}&cursor=${cursor}`
    );

    return { messages: res.data.messages, cursor: res.data.nextCursor };
  },

  async fetchMessagesAround(id: string, messageId: string): Promise<FetchMessageProps> {
    const res = await api.get(`/conversations/${id}/messages?around=${encodeURIComponent(messageId)}`);
    return { messages: res.data.messages, cursor: res.data.nextCursor };
  },

  async searchConversationMessages(id: string, query: string): Promise<MessageSearchResult[]> {
    const res = await api.get(`/conversations/${id}/search`, { params: { q: query } });
    return res.data.messages;
  },

  async fetchConversationMedia(id: string): Promise<ConversationMediaImage[]> {
    const res = await api.get(`/conversations/${id}/media`);
    return res.data.images;
  },

  async sendDirectMessage(
    recipientId: string,
    content: string = "",
    imgUrl?: string,
    conversationId?: string,
    imageExpirySeconds?: number,
    replyToMessageId?: string
  ) {
    const res = await api.post("/messages/direct", {
      recipientId,
      content,
      imgUrl,
      conversationId,
      imageExpirySeconds,
      replyToMessageId,
    });

    return res.data.message;
  },

  async sendGroupMessage(
    conversationId: string,
    content: string = "",
    imgUrl?: string,
    imageExpirySeconds?: number,
    replyToMessageId?: string
  ) {
    const res = await api.post("/messages/group", {
      conversationId,
      content,
      imgUrl,
      imageExpirySeconds,
      replyToMessageId,
    });
    return res.data.message;
  },

  async forwardMessage(messageId: string, conversationId: string) {
    const res = await api.post("/messages/forward", { messageId, conversationId });
    return res.data.message;
  },

  async deleteMessage(conversationId: string, messageId: string) {
    const res = await api.delete(`/messages/${conversationId}/${messageId}`);
    return res.data as { conversationId: string; messageId: string; conversation: ConversationResponse["conversations"][number] };
  },

  async markAsSeen(conversationId: string) {
    const res = await api.patch(`/conversations/${conversationId}/seen`);
    return res.data;
  },

  async createConversation(
    type: "direct" | "group",
    name: string,
    memberIds: string[]
  ) {
    const res = await api.post("/conversations", { type, name, memberIds });
    return res.data.conversation;
  },
};
