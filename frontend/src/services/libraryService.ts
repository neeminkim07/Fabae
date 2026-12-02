import api from "@/lib/axios";

export type LibrarySourceType = "message" | "story" | "upload";
export type LibraryFilter = "all" | LibrarySourceType;
export type LibraryDateFilter = "all" | "7d" | "30d";

export interface LibraryItem {
  _id: string;
  sourceType: LibrarySourceType;
  sourceId: string | null;
  sourceCreatedAt: string;
  savedAt: string;
}

export const libraryService = {
  async list(sourceType: LibraryFilter, dateRange: LibraryDateFilter): Promise<LibraryItem[]> {
    const response = await api.get("/library", { params: { sourceType, dateRange } });
    return response.data.items;
  },

  async save(sourceType: LibrarySourceType, sourceId: string): Promise<LibraryItem> {
    const response = await api.post("/library", { sourceType, sourceId });
    return response.data.item;
  },

  async upload(file: File): Promise<LibraryItem> {
    const formData = new FormData();
    formData.append("image", file);
    const response = await api.post("/library/upload", formData);
    return response.data.item;
  },

  async fetchImage(itemId: string): Promise<Blob> {
    const response = await api.get(`/library/${itemId}/image`, { responseType: "blob" });
    return response.data;
  },

  async delete(itemId: string): Promise<void> {
    await api.delete(`/library/${itemId}`);
  },
};
