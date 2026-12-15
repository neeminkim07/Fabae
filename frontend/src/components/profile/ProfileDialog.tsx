import type { Dispatch, SetStateAction } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import ProfileCard from "./ProfileCard";
import { useAuthStore } from "@/stores/useAuthStore";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import PersonalInfoForm from "./PersonalInfoForm";
import PreferencesForm from "./PreferencesForm";
import PrivacySettings from "./PrivacySettings";

interface ProfileDialogProps {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
}

const ProfileDialog = ({ open, setOpen }: ProfileDialogProps) => {
  const { user } = useAuthStore();
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
    >
      <DialogContent className="beautiful-scrollbar max-h-[92dvh] w-[calc(100vw-2rem)] max-w-4xl overflow-y-auto rounded-2xl p-5 sm:max-w-4xl sm:p-6">
        <div className="mx-auto max-w-4xl">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Hồ sơ & Cài đặt
            </DialogTitle>
          </DialogHeader>

          <ProfileCard user={user} />

          <Tabs
            defaultValue="personal"
            className="mt-5"
          >
            <TabsList className="grid h-auto w-full grid-cols-3 rounded-xl border border-border bg-muted/60 p-1">
              <TabsTrigger
                value="personal"
                className="rounded-lg py-2 text-sm font-medium data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-xs"
              >
                Tài Khoản
              </TabsTrigger>
              <TabsTrigger
                value="preferences"
                className="rounded-lg py-2 text-sm font-medium data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-xs"
              >
                Cấu Hình
              </TabsTrigger>
              <TabsTrigger
                value="privacy"
                className="rounded-lg py-2 text-sm font-medium data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-xs"
              >
                Bảo Mật
              </TabsTrigger>
            </TabsList>

            <TabsContent value="personal">
              <PersonalInfoForm userInfo={user} />
            </TabsContent>

            <TabsContent value="preferences">
              <PreferencesForm />
            </TabsContent>

            <TabsContent value="privacy">
              <PrivacySettings />
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileDialog;
