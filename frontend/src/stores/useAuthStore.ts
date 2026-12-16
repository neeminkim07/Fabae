import { create } from "zustand";
import { toast } from "sonner";
import axios from "axios";
import { authService } from "@/services/authService";
import type { AuthState } from "@/types/store";
import { persist } from "zustand/middleware";
import { useChatStore } from "./useChatStore";
import { useNotificationStore } from "./useNotificationStore";
import { useFriendStore } from "./useFriendStore";

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,
      loading: false,

      setAccessToken: (accessToken) => {
        set({ accessToken });
      },
      setUser: (user) => {
        set({ user });
      },
      clearState: () => {
        set({ accessToken: null, user: null, loading: false });
        useChatStore.getState().reset();
        useNotificationStore.setState({ notifications: [], unreadCount: 0 });
        useFriendStore.setState({ friends: [], receivedList: [], sentList: [], unreadFriendRequestIds: [] });
        localStorage.removeItem("auth-storage");
        localStorage.removeItem("chat-storage");
      },
      signUp: async (username, password, email, firstName, lastName, acceptedTerms) => {
        try {
          set({ loading: true });

          //  gọi api
          await authService.signUp(username, password, email, firstName, lastName, acceptedTerms);

          toast.success(
            "Đăng ký thành công! Bạn sẽ được chuyển sang trang đăng nhập."
          );
          return true;
        } catch (error) {
          console.error(error);
          const responseMessage = axios.isAxiosError<{ message?: unknown }>(error)
            ? error.response?.data?.message
            : undefined;
          const message = typeof responseMessage === "string"
            ? responseMessage
            : axios.isAxiosError(error) && error.code === "ERR_NETWORK"
              ? "Không thể kết nối máy chủ. Hãy kiểm tra backend và thử lại."
              : "Đăng ký không thành công. Vui lòng thử lại.";
          toast.error(message);
          return false;
        } finally {
          set({ loading: false });
        }
      },
      signIn: async (username, password) => {
        try {
          get().clearState();
          set({ loading: true });

          const { accessToken } = await authService.signIn(username, password);
          get().setAccessToken(accessToken);

          await get().fetchMe();
          if (!get().user) return false;

          toast.success("Chào mừng bạn quay lại với Fabae 🎉");
          return true;
        } catch (error) {
          console.error(error);
          toast.error("Đăng nhập không thành công!");
          get().clearState();
          return false;
        } finally {
          set({ loading: false });
        }
      },
      signOut: async () => {
        try {
          await authService.signOut();
          toast.success("Logout thành công!");
        } catch (error) {
          console.error(error);
          toast.error("Lỗi xảy ra khi logout. Hãy thử lại!");
        } finally {
          get().clearState();
        }
      },
      fetchMe: async () => {
        try {
          set({ loading: true });
          const user = await authService.fetchMe();

          set({ user });
        } catch (error) {
          console.error(error);
          set({ user: null, accessToken: null });
          toast.error("Lỗi xảy ra khi lấy dữ liệu người dùng. Hãy thử lại!");
        } finally {
          set({ loading: false });
        }
      },
      refresh: async () => {
        try {
          set({ loading: true });
          const { fetchMe, setAccessToken } = get();
          const accessToken = await authService.refresh();

          setAccessToken(accessToken);
          await fetchMe();
        } catch (error) {
          console.error(error);
          toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!");
          get().clearState();
        } finally {
          set({ loading: false });
        }
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({ user: state.user }), // chỉ persist user
    }
  )
);
