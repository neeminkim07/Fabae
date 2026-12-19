import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router";
import SignInPage from "./pages/SignInPage";
import { Toaster } from "sonner";
import SignUpPage from "./pages/SignUpPage";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import { useThemeStore } from "./stores/useThemeStore";
import { useEffect, type ReactNode } from "react";
import { useAuthStore } from "./stores/useAuthStore";
import { useSocketStore } from "./stores/useSocketStore";
import { pushService } from "./services/pushService";
import AdminReportsPage from "./pages/AdminReportsPage";
import AdminAuditLogsPage from "./pages/AdminAuditLogsPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminAIPage from "./pages/AdminAIPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import LibraryPage from "./pages/LibraryPage";
import { notificationPreferencesService } from "./services/notificationPreferencesService";
import { useNotificationStore } from "./stores/useNotificationStore";
import LegalInfoPage from "./pages/LegalInfoPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import LandingPage from "./pages/LandingPage";
import HomeDashboardPage from "./pages/HomeDashboardPage";
import NotificationsPage from "./pages/NotificationsPage";
import ProfileSettingsPage from "./pages/ProfileSettingsPage";
import AppHeader from "./components/AppHeader";
import AdminCreatorProductsPage from "./pages/AdminCreatorProductsPage";
import { CreatorStorePage } from "./pages/CreatorStorePage";
import PrivateAIChatPage from "./pages/PrivateAIChatPage";

function HomeRoute() {
  const { user } = useAuthStore();

  if (!user) return <LandingPage />;

  return (
      <ProtectedRoute>
        <AppHeader><HomeDashboardPage /></AppHeader>
      </ProtectedRoute>
  );
}

function AdminReportsRoute() {
  const { user } = useAuthStore();
  return user?.role === "admin" ? <AdminReportsPage /> : <Navigate to="/" replace />;
}

function AdminDashboardRoute() {
  const { user } = useAuthStore();
  return user?.role === "admin" ? <AdminDashboardPage /> : <Navigate to="/" replace />;
}

function AdminUsersRoute() {
  const { user } = useAuthStore();
  return user?.role === "admin" ? <AdminUsersPage /> : <Navigate to="/" replace />;
}
function CreatorAdminRoute({ children }: { children: ReactNode }) {
  const { user } = useAuthStore();
  return user?.role === "admin" ? children : <Navigate to="/" replace />;
}

function App() {
  const { isDark, chatTheme, setTheme, setChatTheme } = useThemeStore();
  const { accessToken } = useAuthStore();
  const { connectSocket, disconnectSocket } = useSocketStore();

  useEffect(() => {
    setTheme(isDark);
    setChatTheme(chatTheme);
  }, [isDark, chatTheme]);

  useEffect(() => {
    if (accessToken) {
      connectSocket();
      void notificationPreferencesService.get()
        .then((preferences) => useNotificationStore.getState().setPreferences(preferences))
        .catch((error) => console.warn("Không tải được cài đặt thông báo", error));
    }

    return () => disconnectSocket();
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    const syncPushSubscription = async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription && !cancelled) {
        await pushService.syncExistingSubscription(subscription);
      }
    };
    void syncPushSubscription().catch((error) => {
      console.warn("Không đồng bộ được đăng ký Web Push cho tài khoản hiện tại", error);
    });
    return () => { cancelled = true; };
  }, [accessToken]);

  return (
    <>
      <Toaster richColors />
      <BrowserRouter>
        <Routes>
          {/* public routes */}
          <Route
            path="/signin"
            element={<SignInPage />}
          />
          <Route
            path="/signup"
            element={<SignUpPage />}
          />
          <Route path="/terms" element={<LegalInfoPage kind="terms" />} />
          <Route path="/privacy" element={<LegalInfoPage kind="privacy" />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route path="/" element={<HomeRoute />} />
          <Route path="/admin/creator/products" element={<ProtectedRoute><CreatorAdminRoute><AdminCreatorProductsPage /></CreatorAdminRoute></ProtectedRoute>} />
          <Route element={<ProtectedRoute><Outlet /></ProtectedRoute>}>
            <Route path="/admin" element={<AdminDashboardRoute />} />
            <Route path="/admin/dashboard" element={<AdminDashboardRoute />} />
            <Route path="/admin/ai" element={<CreatorAdminRoute><AdminAIPage /></CreatorAdminRoute>} />
            <Route path="/admin/users" element={<AdminUsersRoute />} />
            <Route path="/admin/reports" element={<AdminReportsRoute />} />
            <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
          </Route>

          {/* protected routes */}
          <Route element={<ProtectedRoute><AppHeader><Outlet /></AppHeader></ProtectedRoute>}>
            <Route path="/chat" element={<HomeDashboardPage />} />
            <Route path="/ai" element={<PrivateAIChatPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<ProfileSettingsPage />} />
            <Route path="/creator" element={<CreatorStorePage />} />
            <Route path="/creator/library" element={<CreatorStorePage library />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;
