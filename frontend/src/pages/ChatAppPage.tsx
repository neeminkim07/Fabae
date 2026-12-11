import ChatWindowLayout from "@/components/chat/ChatWindowLayout";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { useChatStore } from "@/stores/useChatStore";
import { useAuthStore } from "@/stores/useAuthStore";

const ChatAppPage = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [conversationsLoaded, setConversationsLoaded] = useState(false);
    const {
        conversations,
        ownerUserId,
        fetchConversations,
        fetchMessages,
        setActiveConversation,
    } = useChatStore();
    const userId = useAuthStore((state) => state.user?._id ?? null);
    const targetConversationId = searchParams.get("conversation");

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        if (ownerUserId !== userId) {
            useChatStore.setState({
                conversations: [],
                messages: {},
                activeConversationId: null,
                jumpToMessageId: null,
                ownerUserId: userId,
            });
        }
        void fetchConversations().finally(() => {
            if (!cancelled) setConversationsLoaded(true);
        });
        return () => { cancelled = true; };
    }, [userId, fetchConversations]);

    useEffect(() => {
        if (!targetConversationId || !conversationsLoaded) return;

        const targetConversation = conversations.find((conversation) => conversation._id === targetConversationId);
        if (!targetConversation) {
            toast.error("Không tìm thấy cuộc trò chuyện từ thông báo này.");
        } else {
            setActiveConversation(targetConversationId);
            void fetchMessages(targetConversationId);
        }

        setSearchParams((current) => {
            current.delete("conversation");
            return current;
        }, { replace: true });
    }, [targetConversationId, conversationsLoaded, conversations, fetchMessages, setActiveConversation, setSearchParams]);

    if (!conversationsLoaded) {
    return <div className="flex h-dvh items-center justify-center bg-background text-sm text-muted-foreground" role="status">Đang tải cuộc trò chuyện...</div>;
    }

    return(
        <SidebarProvider>
            <AppSidebar />
            <div className="flex h-dvh min-w-0 w-full overflow-hidden p-2">
                <ChatWindowLayout />
            </div>
        </SidebarProvider>
    );
};
export default ChatAppPage;
