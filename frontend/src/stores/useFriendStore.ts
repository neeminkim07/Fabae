import { friendService } from "@/services/friendService";
import type { FriendState } from "@/types/store";
import type { FriendRequest } from "@/types/user";
import { create } from "zustand";
import { toast } from "sonner";
import { useAuthStore } from "./useAuthStore";

const seenRequestsStorageKey = (userId: string) => `friend-requests-seen:${userId}`;

const getSeenRequestIds = (userId: string) => {
  try {
    return JSON.parse(localStorage.getItem(seenRequestsStorageKey(userId)) ?? "[]") as string[];
  } catch {
    return [];
  }
};

export const useFriendStore = create<FriendState>((set, get) => ({
  friends: [],
  loading: false,
  receivedList: [],
  sentList: [],
  unreadFriendRequestIds: [],
  searchByUsername: async (username) => {
    try {
      set({ loading: true });

      const user = await friendService.searchByUsername(username);

      return user;
    } catch (error) {
      console.error("Lỗi xảy ra khi tìm user bằng username", error);
      return null;
    } finally {
      set({ loading: false });
    }
  },
  addFriend: async (to, message) => {
    try {
      set({ loading: true });
      const resultMessage = await friendService.sendFriendRequest(to, message);
      try {
        const requests = await friendService.getAllFriendRequest();
        set({ sentList: requests.sent, receivedList: requests.received });
      } catch (refreshError) {
        console.error("Không thể làm mới danh sách lời mời", refreshError);
      }
      return resultMessage;
    } catch (error) {
      console.error("Lỗi xảy ra khi addFriend", error);
      throw error;
    } finally {
      set({ loading: false });
    }
  },
  getAllFriendRequests: async () => {
    try {
      set({ loading: true });

      const result = await friendService.getAllFriendRequest();
      const { received, sent } = result as { received: FriendRequest[]; sent: FriendRequest[] };
      const userId = useAuthStore.getState().user?._id;
      const seenIds = userId ? getSeenRequestIds(userId) : [];
      const unreadFriendRequestIds = received
        .filter((request) => !seenIds.includes(request._id))
        .map((request) => request._id);

      set({ receivedList: received, sentList: sent, unreadFriendRequestIds });
    } catch (error) {
      console.error("Lỗi xảy ra khi getAllFriendRequests", error);
      toast.error("Không tải được lời mời kết bạn. Hãy thử lại.");
      throw error;
    } finally {
      set({ loading: false });
    }
  },
  markFriendRequestsRead: () => {
    const userId = useAuthStore.getState().user?._id;
    const { receivedList } = get();
    if (userId) {
      try {
        localStorage.setItem(
          seenRequestsStorageKey(userId),
          JSON.stringify(receivedList.map((request) => request._id)),
        );
      } catch (error) {
        console.warn("Không lưu được trạng thái đã xem lời mời kết bạn", error);
      }
    }
    set({ unreadFriendRequestIds: [] });
  },
  acceptRequest: async (requestId) => {
    try {
      set({ loading: true });
      await friendService.acceptRequest(requestId);
      await get().getFriends();

      set((state) => ({
        receivedList: state.receivedList.filter((r) => r._id !== requestId),
      }));
    } catch (error) {
      console.error("Lỗi xảy ra khi acceptRequest", error);
      throw error;
    } finally {
      set({ loading: false });
    }
  },
  declineRequest: async (requestId) => {
    try {
      set({ loading: true });
      await friendService.declineRequest(requestId);

      set((state) => ({
        receivedList: state.receivedList.filter((r) => r._id !== requestId),
      }));
    } catch (error) {
      console.error("Lỗi xảy ra khi declineRequest", error);
      throw error;
    } finally {
      set({ loading: false });
    }
  },
  getFriends: async () => {
    try {
      set({ loading: true });
      const friends = await friendService.getFriendList();
      set({ friends: friends });
    } catch (error) {
      console.error("Lỗi xảy ra khi load friends", error);
      toast.error("Không tải được danh sách bạn bè.");
    } finally {
      set({ loading: false });
    }
  },
}));
