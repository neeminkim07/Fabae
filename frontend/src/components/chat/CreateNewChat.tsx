import { useFriendStore } from "@/stores/useFriendStore";
import { Card } from "../ui/card";
import { Dialog, DialogTrigger } from "../ui/dialog";
import { MessageCircle } from "lucide-react";
import FriendListModal from "../createNewChat/FriendListModal";

const CreateNewChat = () => {
  const { getFriends } = useFriendStore();

  const handleGetFriends = async () => {
    await getFriends();
  };

  return (
    <div className="flex gap-2">
      <Card
        className="flex-1 cursor-pointer rounded-xl border border-primary/25 bg-gradient-to-r from-sky-500/12 via-indigo-500/10 to-pink-500/12 p-2.5 shadow-none transition-smooth hover:border-primary/50 hover:from-sky-500/20 hover:to-pink-500/20 group/card"
        onClick={handleGetFriends}
      >
        <Dialog>
          <DialogTrigger>
            <div className="flex items-center gap-3">
              <div className="flex size-8 items-center justify-center rounded-xl bg-gradient-chat text-white shadow-xs transition-transform group-hover/card:scale-105">
                <MessageCircle className="size-4" />
              </div>
              <span className="text-sm font-semibold text-foreground">
                Gửi tin nhắn mới
              </span>
            </div>
          </DialogTrigger>

          <FriendListModal />
        </Dialog>
      </Card>
    </div>
  );
};

export default CreateNewChat;