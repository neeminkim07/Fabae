import { BellRing, Shield, UserRound } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProfileCard from "@/components/profile/ProfileCard";
import PersonalInfoForm from "@/components/profile/PersonalInfoForm";
import PreferencesForm from "@/components/profile/PreferencesForm";
import PrivacySettings from "@/components/profile/PrivacySettings";
import { useAuthStore } from "@/stores/useAuthStore";
import "./home-dashboard.css";
import "./profile-settings-page.css";

export default function ProfileSettingsPage() {
  const user = useAuthStore((state) => state.user);

  return <main className="home-dashboard profile-settings-page">
    <div className="profile-settings-shell">
      <section className="profile-settings-main" aria-labelledby="profile-settings-title">
        <div className="profile-settings-heading">
          <div>
            <p className="profile-settings-eyebrow">KHÔNG GIAN CỦA BẠN</p>
            <h1 id="profile-settings-title">Hồ sơ &amp; Cài đặt</h1>
            <p>Quản lý hồ sơ, trải nghiệm và quyền riêng tư trong một không gian riêng.</p>
          </div>
        </div>

        <div className="profile-settings-layout">
          <aside className="profile-settings-identity">
            <ProfileCard user={user} />
          </aside>

          <Tabs defaultValue="personal" orientation="vertical" className="profile-settings-workspace">
            <TabsList className="profile-settings-tabs" aria-label="Các mục hồ sơ và cài đặt">
              <TabsTrigger value="personal"><UserRound size={18} /><span><strong>Tài khoản</strong><small>Thông tin cá nhân</small></span></TabsTrigger>
              <TabsTrigger value="preferences"><BellRing size={18} /><span><strong>Cấu hình</strong><small>Giao diện và tùy chọn</small></span></TabsTrigger>
              <TabsTrigger value="privacy"><Shield size={18} /><span><strong>Bảo mật</strong><small>Quyền riêng tư</small></span></TabsTrigger>
            </TabsList>
            <TabsContent value="personal" className="profile-settings-panel">
              <PersonalInfoForm userInfo={user} />
            </TabsContent>
            <TabsContent value="preferences" className="profile-settings-panel">
              <PreferencesForm />
            </TabsContent>
            <TabsContent value="privacy" className="profile-settings-panel">
              <PrivacySettings />
            </TabsContent>
          </Tabs>
        </div>
      </section>
    </div>
  </main>;
}
