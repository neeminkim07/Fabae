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

  async getPage(before?: string) {
    const res = await api.get<{ notifications: AppNotification[]; nextCursor: string | null }>("/notifications", { params: before ? { before } : undefined });
    return res.data;
  },

  async markRead(id: string) {
    const res = await api.patch<{ readAt: string }>("/notifications/" + encodeURIComponent(id) + "/read");
    return res.data.readAt;
  },
};
