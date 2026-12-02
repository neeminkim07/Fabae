import { create } from "zustand";
import { toast } from "sonner";
import { notificationService } from "@/services/notificationService";
import type { NotificationState } from "@/types/store";

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  unreadCount: 0,
  preferences: { messages: true, friendRequests: true, friendActivity: true, sound: true },
  setPreferences: (preferences) => set({ preferences }),
  loadNotifications: async () => {
    try {
      const notifications = await notificationService.getAll();
      set({
        notifications,
        unreadCount: notifications.filter((notification) => !notification.readAt).length,
      });
    } catch (error) {
      console.error("Không tải được thông báo", error);
      toast.error("Không tải được thông báo. Hãy thử lại.");
      throw error;
    }
  },
  markNotificationsRead: async () => {
    await notificationService.markAllRead();
    const readAt = new Date().toISOString();
    set((state) => ({
      notifications: state.notifications.map((notification) => ({ ...notification, readAt: notification.readAt ?? readAt })),
      unreadCount: 0,
    }));
  },
  addNotification: (notification) => set((state) => {
    if (state.notifications.some((item) => item._id === notification._id)) return state;
    return {
      notifications: [notification, ...state.notifications].slice(0, 50),
      unreadCount: state.unreadCount + (notification.readAt ? 0 : 1),
    };
  }),
}));
