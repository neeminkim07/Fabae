import { useChatStore } from "@/stores/useChatStore";
import GroupChatCard from "./GroupChatCard";

const GroupChatList = () => {
  const { conversations } = useChatStore();

  if (!conversations) return;

  const groupchats = conversations.filter((convo) => convo.type === "group");
  if (groupchats.length === 0) {
    return <p className="px-2 py-3 text-xs leading-relaxed text-muted-foreground">Chưa có nhóm chat. Tạo nhóm để trò chuyện cùng bạn bè.</p>;
  }
  return (
    <div className="flex-1 space-y-1">
      {groupchats.map((convo) => (
      <GroupChatCard convo={convo} key={convo._id} />
    ))}
    </div>
  );
};

export default GroupChatList;
