import api from "@/lib/axios";

export type PrivacySettings = {
  storyVisibility: "friends" | "private";
  allowFriendRequests: boolean;
  showOnlineStatus: boolean;
};

export const privacyUpdatedEvent = "fabae:privacy-updated";

export const privacyService = {
  async get() {
    const { data } = await api.get<{ privacy: PrivacySettings }>("/users/me/privacy");
    return data.privacy;
  },
  async update(settings: Partial<PrivacySettings>) {
    const { data } = await api.patch<{ privacy: PrivacySettings }>("/users/me/privacy", settings);
    window.dispatchEvent(new CustomEvent(privacyUpdatedEvent, { detail: data.privacy }));
    return data.privacy;
  },
};
