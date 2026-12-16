import { create } from "zustand";
import type { Message } from "@/types/chat";

export const useMessageReplyStore = create<{
  reply: Message | null;
  setReply: (message: Message | null) => void;
}>((set) => ({
  reply: null,
  setReply: (reply) => set({ reply }),
}));
