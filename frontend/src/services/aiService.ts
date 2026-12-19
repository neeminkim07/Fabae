import api from "@/lib/axios";

export interface PrivateAIMessage {
  _id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export const aiService = {
  async getPrivateMessages() {
    const response = await api.get("/ai/private/messages");
    return response.data as { messages: PrivateAIMessage[]; configured: boolean };
  },
  async sendPrivateMessage(content: string) {
    const response = await api.post("/ai/private/messages", { content });
    return response.data as { messages: PrivateAIMessage[] };
  },
  async clearPrivateMessages() {
    await api.delete("/ai/private/messages");
  },
};
