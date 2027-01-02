export interface Participant {
  _id: string;
  displayName: string;
  avatarUrl?: string | null;
  joinedAt: string;
}

export interface SeenUser {
  _id: string;
  displayName?: string;
  avatarUrl?: string | null;
}

export interface Group {
  name: string;
  createdBy: string;
}

export interface LastMessage {
  _id: string;
  content: string;
  createdAt: string;
  sender: {
    _id: string | null;
    displayName: string;
    avatarUrl?: string | null;
  };
}

export interface Conversation {
  _id: string;
  type: "direct" | "group";
  isPinned?: boolean;
  isBlocked?: boolean;
  blockedByMe?: boolean;
  group: Group | null;
  participants: Participant[];
  lastMessageAt: string;
  seenBy: SeenUser[];
  lastMessage: LastMessage | null;
  unreadCounts: Record<string, number>; // key = userId, value = unread count
  createdAt: string;
  updatedAt: string;
}

export interface ConversationResponse {
  conversations: Conversation[];
}

export interface Message {
  _id: string;
  conversationId: string;
  senderId: string | null;
  senderType?: "user" | "ai";
  senderDisplayName?: string | null;
  content: string | null;
  imgUrl?: string | null;
  isStoryReply?: boolean;
  replyStoryId?: string | null;
  replyToMessageId?: string | null;
  replyPreview?: { senderId: string; content: string | null; hasImage: boolean } | null;
  isForwarded?: boolean;
  imageExpiresAt?: string | null;
  imageExpired?: boolean;
  isDeleted?: boolean;
  updatedAt?: string | null;
  createdAt: string;
  isOwn?: boolean;
}

export interface MessageSearchResult extends Message {
  senderDisplayName: string;
}

export interface ConversationMediaImage extends Message {
  senderDisplayName: string;
}
