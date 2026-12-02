import api from "@/lib/axios";
import type { AppNotification } from "@/types/user";

export const notificationService = {
  async getAll() {
    const res = await api.get<{ notifications: AppNotification[] }>("/notifications");
    return res.data.notifications;
  },

  async markAllRead() {
    await api.patch("/notifications/read");
  },
};
