export interface User {
  _id: string;
  username: string;
  email: string;
  role?: "user" | "admin";
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  phone?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Friend {
  _id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  isBlocked?: boolean;
}

export interface FriendRequest {
  _id: string;
  from?: {
    _id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
  };
  to?: {
    _id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
  };
  message: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  _id: string;
  type: string;
  message: string;
  readAt: string | null;
  createdAt: string;
  actor?: {
    _id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
  } | null;
}
