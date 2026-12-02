import api from "@/lib/axios";

export type BlockedUser = {
  _id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  blockedAt: string;
};

export const blockService = {
  async list() {
    const { data } = await api.get<{ users: BlockedUser[] }>("/users/blocks");
    return data.users;
  },
  async block(userId: string) {
    await api.post(`/users/blocks/${userId}`);
  },
  async unblock(userId: string) {
    await api.delete(`/users/blocks/${userId}`);
  },
};
