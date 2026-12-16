import { useEffect, useState } from "react";
import { LoaderCircle, Search, Sticker, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type GiphyKind = "gifs" | "stickers";
type GiphyRendition = { url?: string; webp?: string; mp4?: string };
type GiphyItem = {
  id: string;
  title: string;
  images: {
    fixed_width?: GiphyRendition;
    fixed_width_small?: GiphyRendition;
    downsized?: GiphyRendition;
  };
};

const apiKey = import.meta.env.VITE_GIPHY_API_KEY?.trim();

export default function GiphyPickerDialog({
  open,
  onOpenChange,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (file: File) => void;
}) {
  const [kind, setKind] = useState<GiphyKind>("gifs");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<GiphyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [selecting, setSelecting] = useState(false);

  useEffect(() => {
    if (!open || !apiKey) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const search = query.trim();
      const endpoint = search ? "search" : "trending";
      const params = new URLSearchParams({ api_key: apiKey, limit: "24", rating: "g", lang: "vi" });
      if (search) params.set("q", search.slice(0, 50));
      setLoading(true);
      setLoadError("");
      void fetch(`https://api.giphy.com/v1/${kind}/${endpoint}?${params}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? "Khóa GIPHY chưa hợp lệ." : "Không tải được nội dung GIPHY.");
          return response.json() as Promise<{ data?: GiphyItem[] }>;
        })
        .then((result) => setItems(result.data ?? []))
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setItems([]);
          setLoadError(error instanceof Error ? error.message : "Không tải được nội dung GIPHY.");
        })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [kind, open, query]);

  const selectItem = async (item: GiphyItem) => {
    if (selecting) return;
    const mediaUrl = item.images.fixed_width_small?.url ?? item.images.fixed_width?.url ?? item.images.downsized?.url;
    if (!mediaUrl) { toast.error("GIF này không có định dạng tải được."); return; }
    setSelecting(true);
    try {
      const response = await fetch(mediaUrl);
      if (!response.ok) throw new Error("Không tải được GIF từ GIPHY.");
      const blob = await response.blob();
      const mime = blob.type.toLowerCase().split(";")[0];
      if (!["image/gif", "image/webp", "image/png", "image/jpeg"].includes(mime)) {
        throw new Error("Định dạng GIF hoặc sticker này chưa được hỗ trợ.");
      }
      if (blob.size > 5 * 1024 * 1024) throw new Error("Nội dung vượt quá giới hạn 5 MB.");
      const extension = mime === "image/jpeg" ? "jpg" : mime.split("/")[1];
      const safeTitle = item.title?.trim().replace(/[^\p{L}\p{N}-]+/gu, "-").slice(0, 48) || "giphy";
      onSelect(new File([blob], `${safeTitle}.${extension}`, { type: mime }));
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể chọn nội dung này.");
    } finally {
      setSelecting(false);
    }
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-h-[86dvh] w-[min(720px,calc(100%-24px))] max-w-none overflow-hidden gap-0 p-0 sm:max-w-none">
      <DialogHeader className="gap-3 border-b border-border px-5 pb-4 pt-5 sm:px-6">
        <div className="flex items-start justify-between gap-5 pr-8">
          <div className="space-y-1">
            <DialogTitle className="flex items-center gap-2 text-lg"><Sticker className="size-5 text-primary" /> GIF và sticker</DialogTitle>
            <DialogDescription>Chọn nội dung để thêm vào tin nhắn.</DialogDescription>
          </div>
          <span className="shrink-0 rounded-md bg-muted px-2.5 py-1.5 text-[10px] font-bold tracking-wide text-muted-foreground">Powered By GIPHY</span>
        </div>
        <div className="flex gap-2" role="tablist" aria-label="Loại nội dung GIPHY">
          {([{ id: "gifs", label: "GIF", icon: WandSparkles }, { id: "stickers", label: "Sticker", icon: Sticker }] as const).map((tab) => {
            const Icon = tab.icon;
            return <button key={tab.id} type="button" role="tab" aria-selected={kind === tab.id}
              className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors ${kind === tab.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
              onClick={() => setKind(tab.id)}><Icon className="size-4" />{tab.label}</button>;
          })}
        </div>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} maxLength={50} onChange={(event) => setQuery(event.target.value)} placeholder={`Tìm ${kind === "gifs" ? "GIF" : "sticker"}…`}
            aria-label={`Tìm ${kind === "gifs" ? "GIF" : "sticker"}`} className="h-10 rounded-xl pl-9" />
        </label>
      </DialogHeader>
      {!apiKey ? <div className="grid min-h-56 place-content-center gap-2 px-6 text-center">
        <p className="font-semibold">Cần cấu hình khóa API GIPHY</p>
        <p className="max-w-md text-sm text-muted-foreground">Tạo khóa web trên trang nhà phát triển GIPHY, thêm <code className="rounded bg-muted px-1">VITE_GIPHY_API_KEY</code> vào <code className="rounded bg-muted px-1">frontend/.env</code>, rồi khởi động lại ứng dụng.</p>
        <a className="mx-auto mt-1 text-sm font-medium text-primary underline-offset-4 hover:underline" href="https://developers.giphy.com/dashboard/" target="_blank" rel="noreferrer">Mở GIPHY Developer Dashboard</a>
      </div> : <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
        {loading ? <div className="grid min-h-48 place-content-center text-muted-foreground"><LoaderCircle className="size-6 animate-spin" /></div>
          : loadError ? <div className="grid min-h-48 place-content-center gap-2 text-center"><p className="text-sm text-destructive">{loadError}</p><p className="text-xs text-muted-foreground">Kiểm tra khóa API và kết nối mạng.</p></div>
            : items.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {items.map((item) => {
                const preview = item.images.fixed_width_small?.url ?? item.images.fixed_width?.url;
                return <button key={item.id} type="button" disabled={selecting || !preview} onClick={() => void selectItem(item)} title={item.title || (kind === "gifs" ? "Chọn GIF" : "Chọn sticker")}
                  className={`group relative aspect-square overflow-hidden rounded-xl bg-muted transition hover:ring-2 hover:ring-primary disabled:opacity-60 ${kind === "stickers" ? "bg-[linear-gradient(45deg,hsl(var(--muted))_25%,transparent_25%,transparent_75%,hsl(var(--muted))_75%),linear-gradient(45deg,hsl(var(--muted))_25%,transparent_25%,transparent_75%,hsl(var(--muted))_75%)] bg-[length:16px_16px] bg-[position:0_0,8px_8px]" : ""}`}>
                  {preview && <img src={preview} alt={item.title || (kind === "gifs" ? "GIF từ GIPHY" : "Sticker từ GIPHY")} loading="lazy" className={`size-full ${kind === "stickers" ? "object-contain p-2" : "object-cover"}`} />}
                </button>;
              })}
            </div> : <div className="grid min-h-48 place-content-center text-sm text-muted-foreground">Không tìm thấy nội dung phù hợp.</div>}
      </div>}
    </DialogContent>
  </Dialog>;
}
