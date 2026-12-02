import api from "@/lib/axios";

export interface StoryItem {
  _id: string;
  userId: string;
  ownerUsername: string;
  ownerDisplayName: string;
  ownerAvatarUrl: string | null;
  caption: string;
  audience: "friends" | "private";
  expiresAt: string;
  createdAt: string;
  isMine: boolean;
  isViewed: boolean;
  viewCount: number;
}

export const storyService = {
  async list(): Promise<StoryItem[]> {
    const response = await api.get("/stories");
    return response.data.stories;
  },

  async create(file: File, audience: "friends" | "private", caption: string): Promise<StoryItem> {
    const formData = new FormData();
    formData.append("image", file);
    formData.append("audience", audience);
    formData.append("caption", caption);
    const response = await api.post("/stories", formData);
    return response.data.story;
  },

  async fetchImage(storyId: string): Promise<Blob> {
    const response = await api.get(`/stories/${storyId}/image`, { responseType: "blob" });
    return response.data;
  },

  async markViewed(storyId: string): Promise<void> {
    await api.post(`/stories/${storyId}/view`);
  },

  async delete(storyId: string): Promise<void> {
    await api.delete(`/stories/${storyId}`);
  },
};
