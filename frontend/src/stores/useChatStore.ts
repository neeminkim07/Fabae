import { chatService } from "@/services/chatService";
import type { ChatState } from "@/types/store";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useAuthStore } from "./useAuthStore";
import { useSocketStore } from "./useSocketStore";

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: [],
      ownerUserId: null,
      messages: {},
      activeConversationId: null,
      jumpToMessageId: null,
      convoLoading: false, // convo loading
      messageLoading: false,
      loading: false,

      setActiveConversation: (id) => set({ activeConversationId: id, jumpToMessageId: null }),
      clearJumpToMessage: () => set({ jumpToMessageId: null }),
      reset: () => {
        set({
          conversations: [],
          ownerUserId: null,
          messages: {},
          activeConversationId: null,
          jumpToMessageId: null,
          convoLoading: false,
          messageLoading: false,
        });
      },
      fetchConversations: async () => {
        const ownerUserId = useAuthStore.getState().user?._id ?? null;
        try {
          set({ convoLoading: true });
          const { conversations } = await chatService.fetchConversations();
          if (useAuthStore.getState().user?._id !== ownerUserId) {
            set({ convoLoading: false });
            return;
          }
          set({ conversations, ownerUserId, convoLoading: false });
        } catch (error) {
          console.error("Lỗi xảy ra khi fetchConversations:", error);
          set({ convoLoading: false });
        }
      },
      setConversationPinned: async (conversationId, isPinned) => {
        await chatService.setConversationPinned(conversationId, isPinned);
        set((state) => ({
          conversations: state.conversations
            .map((conversation) => conversation._id === conversationId
              ? { ...conversation, isPinned }
              : conversation)
            .sort((left, right) => {
              if (Boolean(left.isPinned) !== Boolean(right.isPinned)) return Number(Boolean(right.isPinned)) - Number(Boolean(left.isPinned));
              return new Date(right.lastMessageAt ?? right.updatedAt).getTime()
                - new Date(left.lastMessageAt ?? left.updatedAt).getTime();
            }),
        }));
      },
      deleteMessage: async (conversationId, messageId) => {
        const deleted = await chatService.deleteMessage(conversationId, messageId);
        set((state) => {
          const stored = state.messages[conversationId];
          return {
            conversations: state.conversations.map((item) => item._id === conversationId
              ? { ...item, ...deleted.conversation }
              : item),
            ...(stored ? {
              messages: {
                ...state.messages,
                [conversationId]: {
                  ...stored,
                  items: stored.items.map((message) => message._id === messageId
                    ? { ...message, content: "Tin nhắn đã bị xóa", imgUrl: null, isDeleted: true,
                      imageExpiresAt: null, replyToMessageId: null, replyPreview: null, isForwarded: false }
                    : message),
                },
              },
            } : {}),
          };
        });
      },
      fetchMessages: async (conversationId) => {
        const { activeConversationId, messages } = get();
        const { user } = useAuthStore.getState();

        const convoId = conversationId ?? activeConversationId;

        if (!convoId) return;

        const current = messages?.[convoId];
        const nextCursor =
          current?.nextCursor === undefined ? "" : current?.nextCursor;

        if (nextCursor === null) return;

        set({ messageLoading: true });

        try {
          const { messages: fetched, cursor } = await chatService.fetchMessages(
            convoId,
            nextCursor
          );

          const processed = fetched.map((m) => ({
            ...m,
            isOwn: m.senderId === user?._id,
          }));

          set((state) => {
            const prev = state.messages[convoId]?.items ?? [];
            const merged = prev.length > 0 ? [...processed, ...prev] : processed;

            return {
              messages: {
                ...state.messages,
                [convoId]: {
                  items: merged,
                  hasMore: !!cursor,
                  nextCursor: cursor ?? null,
                },
              },
            };
          });
        } catch (error) {
          console.error("Lỗi xảy ra khi fetchMessages:", error);
        } finally {
          set({ messageLoading: false });
        }
      },
      fetchMessagesAround: async (conversationId, messageId) => {
        set({ messageLoading: true });
        try {
          const { messages, cursor } = await chatService.fetchMessagesAround(conversationId, messageId);
          const userId = useAuthStore.getState().user?._id;
          const aroundItems = messages.map((message) => ({ ...message, isOwn: message.senderId === userId }));
          set((state) => ({
            activeConversationId: conversationId,
            jumpToMessageId: messageId,
            messages: {
              ...state.messages,
              [conversationId]: {
                // Keep the already loaded recent messages while adding the history window
                // around the search result. Replacing the array here made newer messages
                // disappear as soon as a user jumped to an older result.
                items: Array.from(new Map([
                  ...(state.messages[conversationId]?.items ?? []),
                  ...aroundItems,
                ].map((message) => [message._id, message])).values())
                  .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
                    || left._id.localeCompare(right._id)),
                hasMore: Boolean(cursor),
                nextCursor: cursor ?? null,
              },
            },
          }));
        } finally {
          set({ messageLoading: false });
        }
      },
      sendDirectMessage: async (recipientId, content, imgUrl, imageExpirySeconds, replyToMessageId) => {
        try {
          const { activeConversationId } = get();
          await chatService.sendDirectMessage(
            recipientId,
            content,
            imgUrl,
            activeConversationId || undefined,
            imageExpirySeconds,
            replyToMessageId
          );
          set((state) => ({
            conversations: state.conversations.map((c) =>
              c._id === activeConversationId ? { ...c, seenBy: [] } : c
            ),
          }));
        } catch (error) {
          console.error("Lỗi xảy ra khi gửi direct message", error);
          throw error;
        }
      },
      sendGroupMessage: async (conversationId, content, imgUrl, imageExpirySeconds, replyToMessageId) => {
        try {
          await chatService.sendGroupMessage(conversationId, content, imgUrl, imageExpirySeconds, replyToMessageId);
          set((state) => ({
            conversations: state.conversations.map((c) =>
              c._id === get().activeConversationId ? { ...c, seenBy: [] } : c
            ),
          }));
        } catch (error) {
          console.error("Lỗi xảy ra gửi group message", error);
          throw error;
        }
      },
      addMessage: async (message) => {
        try {
          const { user } = useAuthStore.getState();
          const { fetchMessages } = get();

          message.isOwn = message.senderId === user?._id;

          const convoId = message.conversationId;

          let prevItems = get().messages[convoId]?.items ?? [];

          if (prevItems.length === 0) {
            await fetchMessages(message.conversationId);
            prevItems = get().messages[convoId]?.items ?? [];
          }

          set((state) => {
            if (prevItems.some((m) => m._id === message._id)) {
              return state;
            }

            return {
              messages: {
                ...state.messages,
                [convoId]: {
                  items: [...prevItems, message],
                  hasMore: state.messages[convoId].hasMore,
                  nextCursor: state.messages[convoId].nextCursor ?? undefined,
                },
              },
            };
          });
        } catch (error) {
          console.error("Lỗi xảy khi ra add message:", error);
        }
      },
      updateConversation: (conversation) => {
        set((state) => ({
          conversations: state.conversations
            .map((c) => c._id === conversation._id ? { ...c, ...conversation } : c)
            .sort((left, right) => {
              if (Boolean(left.isPinned) !== Boolean(right.isPinned)) return Number(Boolean(right.isPinned)) - Number(Boolean(left.isPinned));
              return new Date(right.lastMessageAt ?? right.updatedAt).getTime()
                - new Date(left.lastMessageAt ?? left.updatedAt).getTime();
            }),
        }));
      },
      upsertConversation: (conversation) => {
        set((state) => {
          const exists = state.conversations.some((item) => item._id === conversation._id);
          const conversations = exists
            ? state.conversations.map((item) => item._id === conversation._id ? { ...item, ...conversation } : item)
            : [conversation, ...state.conversations];
          return {
            conversations: conversations.sort((left, right) => {
              if (Boolean(left.isPinned) !== Boolean(right.isPinned)) return Number(Boolean(right.isPinned)) - Number(Boolean(left.isPinned));
              return new Date(right.lastMessageAt ?? right.updatedAt).getTime()
                - new Date(left.lastMessageAt ?? left.updatedAt).getTime();
            }),
          };
        });
      },
      markAsSeen: async () => {
        try {
          const { user } = useAuthStore.getState();
          const { activeConversationId, conversations } = get();

          if (!activeConversationId || !user) {
            return;
          }

          const convo = conversations.find((c) => c._id === activeConversationId);

          if (!convo) {
            return;
          }

          if ((convo.unreadCounts?.[user._id] ?? 0) === 0) {
            return;
          }

          await chatService.markAsSeen(activeConversationId);

          set((state) => ({
            conversations: state.conversations.map((c) =>
              c._id === activeConversationId && c.lastMessage
                ? {
                    ...c,
                    unreadCounts: {
                      ...c.unreadCounts,
                      [user._id]: 0,
                    },
                  }
                : c
            ),
          }));
        } catch (error) {
          console.error("Lỗi xảy ra khi gọi markAsSeen trong store", error);
        }
      },
      addConvo: (convo) => {
        set((state) => {
          const exists = state.conversations.some(
            (c) => c._id.toString() === convo._id.toString()
          );

          return {
            conversations: exists
              ? state.conversations
              : [convo, ...state.conversations],
            activeConversationId: convo._id,
          };
        });
      },
      createConversation: async (type, name, memberIds) => {
        try {
          set({ loading: true });
          const conversation = await chatService.createConversation(
            type,
            name,
            memberIds
          );

          get().addConvo(conversation);

          useSocketStore
            .getState()
            .socket?.emit("join-conversation", conversation._id);
          return conversation;
        } catch (error) {
          console.error("Lỗi xảy ra khi gọi createConversation trong store", error);
          throw error;
        } finally {
          set({ loading: false });
        }
      },
    }),
    {
      name: "chat-storage",
      partialize: (state) => ({
        conversations: state.conversations,
        ownerUserId: state.ownerUserId,
      }),
    }
  )
);
