import { create } from "zustand";
import { io, type Socket } from "socket.io-client";
import { useAuthStore } from "./useAuthStore";
import type { SocketState } from "@/types/store";
import type { Participant } from "@/types/chat";
import { useChatStore } from "./useChatStore";
import { useFriendStore } from "./useFriendStore";
import { toast } from "sonner";
import { playNotificationPing } from "@/lib/notificationSound";
import { useNotificationStore } from "./useNotificationStore";

const baseURL = import.meta.env.VITE_SOCKET_URL;

export const useSocketStore = create<SocketState>((set, get) => ({
  socket: null,
  onlineUsers: [],
  connectSocket: () => {
    const accessToken = useAuthStore.getState().accessToken;
    const existingSocket = get().socket;

    if (existingSocket) return; // tránh tạo nhiều socket

    useFriendStore.setState({
      receivedList: [],
      sentList: [],
      unreadFriendRequestIds: [],
    });
    useNotificationStore.setState({
      notifications: [], unreadCount: 0,
      preferences: { messages: true, friendRequests: true, friendActivity: true, sound: true },
    });

    const socket: Socket = io(baseURL, {
      auth: (callback) => callback({ token: useAuthStore.getState().accessToken ?? accessToken }),
      transports: ["websocket"],
    });

    set({ socket });

    socket.on("connect", () => {
      console.log("Đã kết nối với socket");
      void useFriendStore.getState().getAllFriendRequests().catch(() => undefined);
      void useNotificationStore.getState().loadNotifications().catch(() => undefined);
    });

    socket.on("disconnect", (reason) => {
      if (reason !== "io server disconnect") return;
      set({ socket: null, onlineUsers: [] });
      useAuthStore.getState().clearState();
    });

    socket.on("new-friend-request", ({ from }) => {
      void useFriendStore.getState().getAllFriendRequests().catch(() => undefined);
      const preferences = useNotificationStore.getState().preferences;
      if (preferences.friendRequests) {
        const senderName = from?.displayName ?? "Ai đó";
        toast.info(`Lời mời kết bạn mới từ ${senderName}`);
        if (preferences.sound) playNotificationPing();
      }
    });

    socket.on("friend-request-accepted", ({ notification }) => {
      useNotificationStore.getState().addNotification(notification);
      void useFriendStore.getState().getAllFriendRequests().catch(() => undefined);
      void useFriendStore.getState().getFriends();
      const preferences = useNotificationStore.getState().preferences;
      if (preferences.friendActivity) {
        toast.success(notification.message);
        if (preferences.sound) playNotificationPing();
      }
    });

    socket.on("friend-request-declined", ({ notification }) => {
      useNotificationStore.getState().addNotification(notification);
      void useFriendStore.getState().getAllFriendRequests().catch(() => undefined);
      const preferences = useNotificationStore.getState().preferences;
      if (preferences.friendActivity) {
        toast.info(notification.message);
        if (preferences.sound) playNotificationPing();
      }
    });

    socket.on("story-created", ({ notification }) => {
      useNotificationStore.getState().addNotification(notification);
      window.dispatchEvent(new Event("fabae-stories-updated"));
      const preferences = useNotificationStore.getState().preferences;
      if (preferences.friendActivity) {
        toast.info(notification.message);
        if (preferences.sound) playNotificationPing();
      }
    });

    // online users
    socket.on("online-users", (userIds) => {
      set({ onlineUsers: userIds });
    });

    socket.on("profile-avatar-updated", ({ userId, avatarUrl }: { userId: string; avatarUrl: string }) => {
      const authState = useAuthStore.getState();
      if (authState.user?._id === userId) authState.setUser({ ...authState.user, avatarUrl });
      useChatStore.setState((state) => ({
        conversations: state.conversations.map((conversation) => ({
          ...conversation,
          participants: conversation.participants.map((participant) =>
            participant._id === userId ? { ...participant, avatarUrl } : participant),
          lastMessage: conversation.lastMessage?.sender._id === userId
            ? { ...conversation.lastMessage, sender: { ...conversation.lastMessage.sender, avatarUrl } }
            : conversation.lastMessage,
          seenBy: conversation.seenBy.map((user) => user._id === userId ? { ...user, avatarUrl } : user),
        })),
      }));
      useFriendStore.setState((state) => ({
        friends: state.friends.map((friend) => friend._id === userId ? { ...friend, avatarUrl } : friend),
        receivedList: state.receivedList.map((request) => ({
          ...request,
          from: request.from?._id === userId ? { ...request.from, avatarUrl } : request.from,
          to: request.to?._id === userId ? { ...request.to, avatarUrl } : request.to,
        })),
        sentList: state.sentList.map((request) => ({
          ...request,
          from: request.from?._id === userId ? { ...request.from, avatarUrl } : request.from,
          to: request.to?._id === userId ? { ...request.to, avatarUrl } : request.to,
        })),
      }));
      useNotificationStore.setState((state) => ({
        notifications: state.notifications.map((notification) => notification.actor?._id === userId
          ? { ...notification, actor: { ...notification.actor, avatarUrl } }
          : notification),
      }));
      window.dispatchEvent(new CustomEvent("profile-avatar-updated", { detail: { userId, avatarUrl } }));
    });

    // new message
    socket.on("new-message", ({ message, conversation, unreadCounts }) => {
      const { activeConversationId, upsertConversation, markAsSeen } = useChatStore.getState();
      const currentUserId = useAuthStore.getState().user?._id;
      if (!currentUserId || !conversation.participants.some((participant: Participant) => participant._id === currentUserId)) {
        console.warn("Bỏ qua sự kiện tin nhắn không thuộc tài khoản đang đăng nhập");
        return;
      }
      const isIncoming = message.senderId !== currentUserId;
      const isConversationOpen = window.location.pathname === "/chat" && activeConversationId === message.conversationId;

      useChatStore.getState().addMessage(message);

      const updatedConversation = {
        ...conversation,
        unreadCounts,
      };
      upsertConversation(updatedConversation);

      if (isIncoming && !isConversationOpen && useNotificationStore.getState().preferences.messages) {
        const sender = conversation.participants.find((participant: Participant) => participant._id === message.senderId);
        const title = conversation.type === "group" && conversation.group?.name
          ? `${sender?.displayName ?? "Tin nhắn mới"} trong ${conversation.group.name}`
          : `Tin nhắn mới từ ${sender?.displayName ?? "bạn bè"}`;
        const description = message.content?.trim() || (message.imgUrl ? "Đã gửi một hình ảnh" : "Bạn có tin nhắn mới");
        toast.info(title, { description: description.slice(0, 120) });
        if (useNotificationStore.getState().preferences.sound) playNotificationPing();
      }

      if (isConversationOpen && isIncoming) markAsSeen();
    });

    socket.on("message-hidden", ({ conversationId, messageId, conversation }) => {
      const currentUserId = useAuthStore.getState().user?._id;
      if (!currentUserId || !conversation?.participants.some((participant: Participant) => participant._id === currentUserId)) return;
      useChatStore.setState((state) => {
        const stored = state.messages[conversationId];
        return {
          conversations: state.conversations.map((item) => item._id === conversationId ? conversation : item),
          ...(stored ? {
            messages: {
              ...state.messages,
              [conversationId]: {
                ...stored,
                items: stored.items.map((message) => message._id === messageId
                  ? { ...message, content: "Tin nhắn đã bị quản trị viên ẩn", imgUrl: null }
                  : message),
              },
            },
          } : {}),
        };
      });
    });

    socket.on("message-deleted", ({ conversationId, messageId, conversation }) => {
      const currentUserId = useAuthStore.getState().user?._id;
      if (!currentUserId || !conversation?.participants.some((participant: Participant) => participant._id === currentUserId)) return;
      useChatStore.setState((state) => {
        const stored = state.messages[conversationId];
        return {
          conversations: state.conversations.map((item) => item._id === conversationId ? conversation : item),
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
    });

    // read message
    socket.on("read-message", ({ conversation, lastMessage }) => {
      const updated = {
        _id: conversation._id,
        lastMessage,
        lastMessageAt: conversation.lastMessageAt,
        unreadCounts: conversation.unreadCounts,
        seenBy: conversation.seenBy,
      };

      useChatStore.getState().updateConversation(updated);
    });

    socket.on("new-conversation", (conversation) => {
      const currentUserId = useAuthStore.getState().user?._id;
      if (!currentUserId || !conversation.participants.some((participant: Participant) => participant._id === currentUserId)) return;
      useChatStore.getState().addConvo(conversation);
      socket.emit("join-conversation", conversation._id);
    });

    socket.on("conversation-pin-updated", ({ conversationId, isPinned }) => {
      useChatStore.getState().updateConversation({ _id: conversationId, isPinned });
    });

    socket.on("block-state-changed", () => {
      void useChatStore.getState().fetchConversations();
      void useFriendStore.getState().getFriends();
    });
  },
  disconnectSocket: () => {
    const socket = get().socket;
    if (socket) {
      socket.disconnect();
      set({ socket: null, onlineUsers: [] });
    } else {
      set({ onlineUsers: [] });
    }
  },
}));
