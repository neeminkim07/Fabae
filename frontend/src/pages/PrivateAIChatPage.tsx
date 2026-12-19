import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, LoaderCircle, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { aiService, type PrivateAIMessage } from "@/services/aiService";

export default function PrivateAIChatPage() {
  const [messages, setMessages] = useState<PrivateAIMessage[]>([]);
  const [configured, setConfigured] = useState(true);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void aiService.getPrivateMessages().then((data) => {
      if (!active) return;
      setMessages(data.messages);
      setConfigured(data.configured);
    }).catch(() => toast.error("Không tải được cuộc trò chuyện với AI.")).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), [messages]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const response = await aiService.sendPrivateMessage(content);
      setMessages((current) => [...current, ...response.messages]);
      setDraft("");
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : null;
      toast.error(typeof data?.message === "string" ? data.message : "Fabae AI chưa thể trả lời.");
    } finally {
      setSending(false);
    }
  };

  const clearHistory = async () => {
    if (!messages.length || !window.confirm("Xóa toàn bộ lịch sử trò chuyện với Fabae AI?")) return;
    try {
      await aiService.clearPrivateMessages();
      setMessages([]);
      toast.success("Đã xóa lịch sử trò chuyện.");
    } catch {
      toast.error("Không xóa được lịch sử trò chuyện.");
    }
  };

  return <main className="mx-auto flex min-h-[calc(100vh-72px)] w-full max-w-4xl flex-col px-4 py-6 sm:px-6">
    <header className="mb-5 flex items-center justify-between gap-3 border-b pb-4">
      <div className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary"><Bot /></span>
        <div><h1 className="text-xl font-semibold">Fabae AI</h1><p className="text-sm text-muted-foreground">Trò chuyện riêng tư với trợ lý AI</p></div>
      </div>
      <Button variant="outline" size="sm" onClick={() => void clearHistory()} disabled={!messages.length}><Trash2 className="mr-2 size-4" />Xóa lịch sử</Button>
    </header>
    {!configured && <div role="status" className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">Fabae AI chưa sẵn sàng. Quản trị viên cần cấu hình GEMINI_API_KEY ở backend.</div>}
    <section aria-live="polite" className="flex-1 space-y-4 overflow-y-auto py-2">
      {loading ? <div className="flex justify-center py-12"><LoaderCircle className="animate-spin" /></div> : messages.length === 0 ? <div className="mx-auto mt-16 max-w-md text-center"><Bot className="mx-auto mb-3 size-9 text-muted-foreground" /><h2 className="font-medium">Bạn muốn hỏi điều gì?</h2><p className="mt-1 text-sm text-muted-foreground">Cuộc trò chuyện này chỉ hiển thị với tài khoản của bạn.</p></div> : messages.map((message) => <article key={message._id} className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "mr-auto border bg-card"}`}>
        {message.content}
      </article>)}
      <div ref={bottomRef} />
    </section>
    <form onSubmit={send} className="mt-4 flex items-end gap-2 border-t pt-4">
      <Textarea aria-label="Tin nhắn cho Fabae AI" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={configured ? "Nhắn tin cho Fabae AI…" : "AI chưa được cấu hình"} maxLength={4000} rows={2} disabled={!configured || sending} className="max-h-40 resize-y" />
      <Button type="submit" size="icon" aria-label="Gửi tin nhắn" disabled={!configured || sending || !draft.trim()}>{sending ? <LoaderCircle className="animate-spin" /> : <Send />}</Button>
    </form>
  </main>;
}
