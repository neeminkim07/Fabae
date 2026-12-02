import api from "@/lib/axios";

export const userService = {
  updateProfile: async (profile: {
    displayName: string;
    username: string;
    email: string;
    phone: string;
    bio: string;
  }) => {
    const res = await api.patch("/users/me", profile);
    return res.data.user;
  },

  uploadAvatar: async (formData: FormData) => {
    const res = await api.post("/users/uploadAvatar", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    if (res.status === 400) {
      throw new Error(res.data.message);
    }

    return res.data;
  },
};
