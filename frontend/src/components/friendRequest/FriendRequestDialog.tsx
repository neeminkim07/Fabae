import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFriendStore } from "@/stores/useFriendStore";
import SentRequests from "./SentRequests";
import ReceivedRequests from "./ReceivedRequests";
import NotificationList from "./NotificationList";
import { useNotificationStore } from "@/stores/useNotificationStore";
import BrowserNotificationControl from "./BrowserNotificationControl";

interface FriendRequestDialogProps {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
}

const FriendRequestDialog = ({ open, setOpen }: FriendRequestDialogProps) => {
  const [tab, setTab] = useState("received");
  const { getAllFriendRequests, markFriendRequestsRead } = useFriendStore();
  const { loadNotifications, markNotificationsRead } = useNotificationStore();

  useEffect(() => {
    const loadRequest = async () => {
      try {
        await Promise.all([getAllFriendRequests(), loadNotifications()]);
        markFriendRequestsRead();
      } catch (error) {
        console.error("Lỗi xảy ra khi load requests", error);
      }
    };

    if (open) loadRequest();
  }, [open, getAllFriendRequests, markFriendRequestsRead, loadNotifications]);

  useEffect(() => {
    if (!open || tab !== "activity") return;
    const markActivitySeen = async () => {
      try {
        await loadNotifications();
        await markNotificationsRead();
      } catch (error) {
        console.error("Lỗi xảy ra khi đánh dấu thông báo đã đọc", error);
      }
    };
    void markActivitySeen();
  }, [open, tab, loadNotifications, markNotificationsRead]);

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="gap-3 pr-8 sm:flex-row sm:items-center sm:justify-between">
          <DialogTitle>Thông báo</DialogTitle>
          <BrowserNotificationControl />
        </DialogHeader>
        <Tabs
          value={tab}
          onValueChange={setTab}
          className="w-full"
        >
          <TabsList className="grid h-auto w-full grid-cols-3 rounded-xl border border-border bg-muted/50 p-1">
            <TabsTrigger value="received">Đã nhận</TabsTrigger>
            <TabsTrigger value="sent">Đã gửi</TabsTrigger>
            <TabsTrigger value="activity">Hoạt động</TabsTrigger>
          </TabsList>

          <TabsContent value="received">
            <ReceivedRequests />
          </TabsContent>

          <TabsContent value="sent">
            <SentRequests />
          </TabsContent>

          <TabsContent value="activity">
            <NotificationList />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default FriendRequestDialog;
