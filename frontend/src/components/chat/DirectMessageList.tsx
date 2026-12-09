import { useChatStore } from "@/stores/useChatStore";
import DirectMessageCard from "./DirectMessageCard";

const DirectMessageList = () => {
  const { conversations } = useChatStore();

  if (!conversations) return;

  const directConversations = conversations.filter((convo) => convo.type === 'direct');

  if (directConversations.length === 0) {
    return <p className="px-2 py-3 text-xs leading-relaxed text-muted-foreground">Chưa có tin nhắn riêng. Thêm bạn bè để bắt đầu trò chuyện.</p>;
  }

  return (
    <div className="flex-1 space-y-1">
      {
        directConversations.map((convo) => (
          <DirectMessageCard
            convo={convo}
            key={convo._id}
          />
        ))
      }
    </div>
  );
};

export default DirectMessageList;
