import api from "@/lib/axios";

export type NotificationPreferences = {
  messages: boolean;
  friendRequests: boolean;
  friendActivity: boolean;
  sound: boolean;
};

export const defaultNotificationPreferences: NotificationPreferences = {
  messages: true,
  friendRequests: true,
  friendActivity: true,
  sound: true,
};

export const notificationPreferencesService = {
  async get() {
    const { data } = await api.get<{ preferences: NotificationPreferences }>("/users/me/notification-preferences");
    return data.preferences;
  },
  async update(patch: Partial<NotificationPreferences>) {
    const { data } = await api.patch<{ preferences: NotificationPreferences }>("/users/me/notification-preferences", patch);
    return data.preferences;
  },
};
