import api from "@/lib/axios";

export type StoryAudience = "friends" | "private" | "everyone" | "selected";
export interface StoryItem {
  _id: string;
  userId: string;
  ownerDisplayName: string;
  ownerAvatarUrl: string | null;
  caption: string;
  audience: StoryAudience;
  createdAt: string;
  isMine: boolean;
  isViewed: boolean;
  viewCount: number;
}
export const storyService = {
  async list(cursor?: string): Promise<{ stories: StoryItem[]; nextCursor: string | null }> {
    const response = await api.get("/stories", { params: cursor ? { cursor } : undefined });
    return response.data;
  },
  async create(file: File, audience: StoryAudience, caption: string, recipientIds: string[] = []): Promise<StoryItem> {
    const data = new FormData();
    data.append("image", file);
    data.append("audience", audience);
    data.append("caption", caption);
    if (audience === "selected") data.append("recipientIds", JSON.stringify(recipientIds));
    return (await api.post("/stories", data)).data.story;
  },
  async fetchImage(id: string): Promise<Blob> {
    return (await api.get(`/stories/${id}/image`, { responseType: "blob" })).data;
  },
  async markViewed(id: string) { await api.post(`/stories/${id}/view`); },
  async reply(id: string, content: string) { await api.post(`/stories/${id}/reply`, { content }); },
  async delete(id: string) { await api.delete(`/stories/${id}`); },
};
