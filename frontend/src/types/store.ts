import type { Socket } from "socket.io-client";
import type { Conversation, Message } from "./chat";
import type { AppNotification, Friend, FriendRequest, User } from "./user";
import type { NotificationPreferences } from "@/services/notificationPreferencesService";

export interface AuthState {
  accessToken: string | null;
  user: User | null;
  loading: boolean;

  setAccessToken: (accessToken: string) => void;
  setUser: (user: User) => void;
  clearState: () => void;
  signUp: (
    username: string,
    password: string,
    email: string,
    firstName: string,
    lastName: string,
    acceptedTerms: boolean
  ) => Promise<boolean>;
  signIn: (username: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  fetchMe: () => Promise<void>;
  refresh: () => Promise<void>;
}

export type ChatThemeId = "rainbow" | "ocean" | "sunset" | "mint" | "berry" | "sunny" | "lavender" | "coral" | "forest" | "slate";

export interface ThemePreviewState {
  id: string;
  name: string;
  chatTheme: ChatThemeId;
  artworkUrl: string;
  scene: string;
}

export interface ThemeState {
  isDark: boolean;
  chatTheme: ChatThemeId;
  activeThemeProductId: string | null;
  themeArtworkUrl: string;
  themeScene: string;
  previewTheme: ThemePreviewState | null;
  toggleTheme: () => void;
  setTheme: (dark: boolean) => void;
  setChatTheme: (theme: ChatThemeId) => void;
  previewStoreTheme: (theme: ChatThemeId, productId: string, name: string, artworkUrl: string, scene: string) => void;
  exitThemePreview: () => void;
  applyStoreTheme: (theme: ChatThemeId, productId: string, artworkUrl: string, scene: string) => void;
  restoreTheme: () => void;
}

export interface ChatState {
  conversations: Conversation[];
  ownerUserId: string | null;
  messages: Record<
    string,
    {
      items: Message[];
      hasMore: boolean; // infinite-scroll
      nextCursor?: string | null; // phân trang
    }
  >;
  activeConversationId: string | null;
  jumpToMessageId: string | null;
  convoLoading: boolean;
  messageLoading: boolean;
  loading: boolean;
  reset: () => void;

  setActiveConversation: (id: string | null) => void;
  fetchConversations: () => Promise<void>;
  setConversationPinned: (conversationId: string, isPinned: boolean) => Promise<void>;
  deleteMessage: (conversationId: string, messageId: string) => Promise<void>;
  fetchMessages: (conversationId?: string) => Promise<void>;
  fetchMessagesAround: (conversationId: string, messageId: string) => Promise<void>;
  clearJumpToMessage: () => void;
  sendDirectMessage: (
    recipientId: string,
    content: string,
    imgUrl?: string,
    imageExpirySeconds?: number,
    replyToMessageId?: string
  ) => Promise<void>;
  sendGroupMessage: (
    conversationId: string,
    content: string,
    imgUrl?: string,
    imageExpirySeconds?: number,
    replyToMessageId?: string
  ) => Promise<void>;
  // add message
  addMessage: (message: Message) => Promise<void>;
  // update convo
  updateConversation: (conversation: Partial<Conversation> & { _id: string }) => void;
  upsertConversation: (conversation: Conversation) => void;
  markAsSeen: () => Promise<void>;
  addConvo: (convo: Conversation) => void;
  createConversation: (
    type: "group" | "direct",
    name: string,
    memberIds: string[]
  ) => Promise<Conversation>;
}

export interface SocketState {
  socket: Socket | null;
  onlineUsers: string[];
  connectSocket: () => void;
  disconnectSocket: () => void;
}

export interface FriendState {
  friends: Friend[];
  loading: boolean;
  receivedList: FriendRequest[];
  sentList: FriendRequest[];
  unreadFriendRequestIds: string[];
  searchByUsername: (username: string) => Promise<User | null>;
  addFriend: (to: string, message?: string) => Promise<string>;
  getAllFriendRequests: () => Promise<void>;
  markFriendRequestsRead: () => void;
  acceptRequest: (requestId: string) => Promise<void>;
  declineRequest: (requestId: string) => Promise<void>;
  getFriends: () => Promise<void>;
}

export interface NotificationState {
  notifications: AppNotification[];
  unreadCount: number;
  preferences: NotificationPreferences;
  setPreferences: (preferences: NotificationPreferences) => void;
  loadNotifications: () => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  addNotification: (notification: AppNotification) => void;
}

export interface UserState {
  updateAvatarUrl: (formData: FormData) => Promise<boolean>;
}
