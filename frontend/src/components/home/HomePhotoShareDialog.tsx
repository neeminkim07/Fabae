import { useEffect, useState } from "react";
import { Download, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { storyService } from "@/services/storyService";
import { chatService } from "@/services/chatService";
import { useChatStore } from "@/stores/useChatStore";
import { useAuthStore } from "@/stores/useAuthStore";

export default function HomePhotoShareDialog({ storyId, open, onOpenChange }: {
  storyId: string | null; open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const conversations = useChatStore((state) => state.conversations);
  const userId = useAuthStore((state) => state.user?._id);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setFile(null); setPreview(null); setFailed(false);
    if (!open || !storyId) return;
    let active = true;
    let url: string | null = null;
    void storyService.fetchImage(storyId).then((blob) => {
      if (!active) return;
      const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" } as Record<string, string>)[blob.type] ?? "jpg";
      const image = new File([blob], "fabae-" + storyId + "." + extension, { type: blob.type });
      url = URL.createObjectURL(image);
      setFile(image); setPreview(url);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [open, storyId]);

  const sendTo = async (conversationId: string) => {
    const conversation = conversations.find((item) => item._id === conversationId);
    if (!file || !conversation || sending) return;
    const other = conversation.participants.find((person) => person._id !== userId);
    if (conversation.type === "direct" && !other) return;
    setSending(true);
    try {
      const imageUrl = await chatService.uploadMessageImage(file, conversationId);
      if (conversation.type === "direct" && other) await chatService.sendDirectMessage(other._id, "", imageUrl, conversationId);
      else await chatService.sendGroupMessage(conversationId, "", imageUrl);
      toast.success("Đã chia sẻ ảnh vào cuộc trò chuyện.");
      onOpenChange(false);
    } catch { toast.error("Không gửi được ảnh. Hãy kiểm tra kết nối và thử lại."); }
    finally { setSending(false); }
  };
  const download = () => {
    if (!file || !preview) return;
    const link = document.createElement("a");
    link.href = preview; link.download = file.name; link.click();
  };
  const nativeShare = async () => {
    if (!file) return;
    try { await navigator.share({ files: [file] }); }
    catch (error) { if (!(error instanceof Error && error.name === "AbortError")) toast.error("Không mở được bảng chia sẻ của thiết bị."); }
  };

  return <Dialog open={open} onOpenChange={(value) => { if (!sending) onOpenChange(value); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>Chia sẻ ảnh</DialogTitle>
        <DialogDescription>Chọn cuộc trò chuyện để gửi ảnh hoặc tải ảnh về máy.</DialogDescription></DialogHeader>
      {preview ? <img src={preview} alt="Ảnh cần chia sẻ" className="mx-auto max-h-44 w-full rounded-xl object-contain bg-muted" />
        : <p role="status" className="text-sm text-muted-foreground">{failed ? "Không tải được ảnh." : "Đang tải ảnh…"}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={!file} onClick={download}><Download size={16} /> Tải xuống</Button>
        {file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }) &&
          <Button type="button" variant="outline" onClick={() => void nativeShare()}><Share2 size={16} /> Chia sẻ thiết bị</Button>}
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold">Gửi vào cuộc trò chuyện</p>
        <div className="max-h-48 space-y-1 overflow-y-auto">
          {conversations.length ? conversations.map((conversation) => {
            const name = conversation.type === "group" ? conversation.group?.name ?? "Nhóm"
              : conversation.participants.find((person) => person._id !== userId)?.displayName ?? "Cuộc trò chuyện";
            return <button key={conversation._id} type="button" disabled={!file || sending}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-accent disabled:opacity-50"
              onClick={() => void sendTo(conversation._id)}><MessageCircle size={16} />{name}</button>;
          }) : <p className="py-2 text-sm text-muted-foreground">Chưa có cuộc trò chuyện để gửi.</p>}
        </div>
      </div>
    </DialogContent>
  </Dialog>;
}
