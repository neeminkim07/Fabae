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
      <DialogContent className="w-[calc(100vw-2rem)] max-w-4xl sm:max-w-4xl overflow-y-auto max-h-[95dvh] p-4 sm:p-6">
        <div className="mx-auto max-w-4xl">
          <DialogHeader className="mb-5">
            <DialogTitle className="text-2xl font-bold text-foreground">
              Profile & Settings
            </DialogTitle>
          </DialogHeader>

          <ProfileCard user={user} />

          <Tabs
            defaultValue="personal"
            className="my-4"
          >
            <TabsList className="grid h-auto w-full grid-cols-3 rounded-xl border border-border bg-muted/50 p-1">
              <TabsTrigger
                value="personal"
                className="data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                Tài Khoản
              </TabsTrigger>
              <TabsTrigger
                value="preferences"
                className="data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                Cấu Hình
              </TabsTrigger>
              <TabsTrigger
                value="privacy"
                className="data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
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
