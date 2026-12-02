import { useAuthStore } from "@/stores/useAuthStore";
import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    withCredentials: true,
});

// gắn access token vào req header
api.interceptors.request.use((config) =>{
    const { accessToken } = useAuthStore.getState();

    if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
    }

    return config;
});

// tự động gọi refresh api khi access token hết hạn
api.interceptors.response.use((res) => res, async (error) =>{
    const originalRequest = error.config;
    if (!originalRequest) return Promise.reject(error);

    // những api ko cần check
    if(originalRequest.url.includes("/auth/signin") || 
        originalRequest.url.includes("/auth/signup") || 
            originalRequest.url.includes("/auth/refresh")
) {
    return Promise.reject(error);
}

    const hasAccessToken = Boolean(originalRequest.headers?.Authorization);
    if(error.response?.status === 403 && hasAccessToken && !originalRequest._authRetry) {
        originalRequest._authRetry = true;

        try {
            const res = await api.post("/auth/refresh", {withCredentials: true});
            const newAccessToken = res.data.accessToken;

            useAuthStore.getState().setAccessToken(newAccessToken);

            originalRequest.headers = originalRequest.headers ?? {};
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return api(originalRequest);

        } catch (refreshError) {
            useAuthStore.getState().clearState();
            return Promise.reject(refreshError);
        }
    }

    return Promise.reject(error);

})

export default api;
