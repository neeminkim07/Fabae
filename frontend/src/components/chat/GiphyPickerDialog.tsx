import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, Search, Sticker, WandSparkles, Smile } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { creatorImage, creatorService, type OwnedProduct } from "@/services/creatorService";

type PickerKind = "gifs" | "stickers" | "emojis";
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
type EmojiItem = { emoji: string; name: string; keywords: string };

const emojiItems: EmojiItem[] = [
  { emoji: "🌿", name: "Lá xanh", keywords: "bạc hà mint peppermint lá cây thiên nhiên" },
  { emoji: "🍃", name: "Lá bay", keywords: "bạc hà mint lá cây thiên nhiên" },
  { emoji: "🌱", name: "Mầm cây", keywords: "cây xanh lá non thiên nhiên" },
  { emoji: "🌻", name: "Hoa hướng dương", keywords: "hoa sunflower vàng" },
  { emoji: "🌼", name: "Hoa vàng", keywords: "hoa cúc" },
  { emoji: "🌸", name: "Hoa anh đào", keywords: "hoa sakura hồng" },
  { emoji: "🌹", name: "Hoa hồng", keywords: "tình yêu rose" },
  { emoji: "🐰", name: "Thỏ", keywords: "thỏ cute dễ thương bunny" },
  { emoji: "🐱", name: "Mèo", keywords: "mèo cat thú cưng" },
  { emoji: "🐼", name: "Gấu trúc", keywords: "panda thú cưng" },
  { emoji: "🐻", name: "Gấu", keywords: "bear thú cưng" },
  { emoji: "🐶", name: "Chó", keywords: "cún dog thú cưng" },
  { emoji: "🦊", name: "Cáo", keywords: "fox thú cưng" },
  { emoji: "🐸", name: "Ếch", keywords: "frog xanh" },
  { emoji: "🦋", name: "Bướm", keywords: "butterfly cánh" },
  { emoji: "🐝", name: "Ong", keywords: "bee mật ong" },
  { emoji: "🍓", name: "Dâu tây", keywords: "strawberry trái cây" },
  { emoji: "🍒", name: "Quả anh đào", keywords: "cherry trái cây" },
  { emoji: "🍑", name: "Quả đào", keywords: "peach trái cây" },
  { emoji: "🍉", name: "Dưa hấu", keywords: "watermelon trái cây" },
  { emoji: "💗", name: "Trái tim hồng", keywords: "heart tình yêu tim" },
  { emoji: "💜", name: "Trái tim tím", keywords: "heart tình yêu tim" },
  { emoji: "❤️", name: "Trái tim đỏ", keywords: "heart tình yêu tim" },
  { emoji: "💛", name: "Trái tim vàng", keywords: "heart tình yêu tim" },
  { emoji: "⭐", name: "Ngôi sao", keywords: "star lấp lánh" },
  { emoji: "🌈", name: "Cầu vồng", keywords: "rainbow màu sắc" },
  { emoji: "✨", name: "Lấp lánh", keywords: "sparkles sao sáng" },
  { emoji: "🔥", name: "Ngọn lửa", keywords: "fire nóng" },
  { emoji: "😂", name: "Cười ra nước mắt", keywords: "haha vui cười" },
  { emoji: "🥰", name: "Mặt cười yêu", keywords: "love vui thương" },
  { emoji: "😊", name: "Mặt cười", keywords: "smile vui" },
  { emoji: "😭", name: "Khóc", keywords: "buồn nước mắt" },
  { emoji: "😎", name: "Mặt kính râm", keywords: "cool ngầu" },
  { emoji: "🤔", name: "Suy nghĩ", keywords: "hmm nghĩ" },
  { emoji: "👏", name: "Vỗ tay", keywords: "clap hoan hô" },
  { emoji: "🎉", name: "Pháo giấy", keywords: "party chúc mừng" },
  { emoji: "🎂", name: "Bánh sinh nhật", keywords: "birthday bánh" },
  { emoji: "🎁", name: "Hộp quà", keywords: "gift quà" },
  { emoji: "☕", name: "Cà phê", keywords: "coffee uống" },
  { emoji: "🍰", name: "Bánh ngọt", keywords: "cake tráng miệng" },
];

const normalizeSearch = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLocaleLowerCase();
const isImagePath = (value: string) => value.startsWith("/") || /^https?:\/\//i.test(value);
const isEmoji = (value: string) => /\p{Extended_Pictographic}/u.test(value);
const apiKey = import.meta.env.VITE_GIPHY_API_KEY?.trim();

export default function GiphyPickerDialog({
  open,
  onOpenChange,
  onSelect,
  onSelectEmoji,
  initialKind,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (file: File) => void;
  onSelectEmoji: (emoji: string) => void;
  initialKind: "gifs" | "emojis";
}) {
  const [kind, setKind] = useState<PickerKind>("gifs");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<GiphyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [selecting, setSelecting] = useState(false);
  const [ownedStickers, setOwnedStickers] = useState<OwnedProduct[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const [libraryError, setLibraryError] = useState(false);
  const filteredEmojis = useMemo(() => {
    const search = normalizeSearch(query.trim());
    if (!search) return emojiItems;
    return emojiItems.filter((item) => normalizeSearch(`${item.name} ${item.keywords} ${item.emoji}`).includes(search));
  }, [query]);
  const filteredOwnedStickers = useMemo(() => {
    const search = normalizeSearch(query.trim());
    return ownedStickers.filter((item) => item.kind === "sticker" && (isEmoji(item.assetValue) || isImagePath(item.assetValue) || isImagePath(item.imagePath)) &&
      (!search || normalizeSearch(`${item.code} ${item.name} ${item.description} ${item.assetValue}`).includes(search)));
  }, [ownedStickers, query]);

  useEffect(() => {
    if (open) { setKind(initialKind); setQuery(""); }
  }, [initialKind, open]);

  useEffect(() => {
    if (!open || kind !== "emojis" || libraryLoaded) return;
    let active = true;
    setLibraryLoading(true);
    setLibraryError(false);
    void creatorService.library().then((items) => {
      if (active) setOwnedStickers(items.filter((item) => item.kind === "sticker"));
    }).catch(() => {
      if (active) setLibraryError(true);
    }).finally(() => {
      if (active) { setLibraryLoaded(true); setLibraryLoading(false); }
    });
    return () => { active = false; };
  }, [kind, libraryLoaded, open]);

  useEffect(() => {
    if (!open || kind === "emojis" || !apiKey) {
      setLoading(false);
      setLoadError("");
      setItems([]);
      return;
    }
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

  const chooseEmoji = (emoji: string) => {
    onSelectEmoji(emoji);
    onOpenChange(false);
  };
  const chooseOwnedSticker = async (item: OwnedProduct) => {
    if (selecting) return;
    if (isEmoji(item.assetValue) && !isImagePath(item.assetValue)) { chooseEmoji(item.assetValue); return; }
    const resourcePath = isImagePath(item.assetValue) ? item.assetValue : item.imagePath;
    if (!resourcePath || !isImagePath(resourcePath)) { toast.error("Sticker này chưa có ảnh dùng được."); return; }
    setSelecting(true);
    try {
      const response = await fetch(creatorImage(resourcePath));
      if (!response.ok) throw new Error("Không tải được sticker đã nhận.");
      const blob = await response.blob();
      const mime = (blob.type || response.headers.get("content-type") || "").toLowerCase().split(";")[0];
      if (!["image/gif", "image/webp", "image/png", "image/jpeg"].includes(mime)) throw new Error("Ảnh sticker có định dạng chưa được hỗ trợ.");
      if (blob.size > 5 * 1024 * 1024) throw new Error("Sticker vượt quá giới hạn 5 MB.");
      const extension = mime === "image/jpeg" ? "jpg" : mime.split("/")[1];
      const filename = item.code.replace(/[^\p{L}\p{N}-]+/gu, "-").slice(0, 48) || "sticker";
      onSelect(new File([blob], `${filename}.${extension}`, { type: mime }));
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể chọn sticker này.");
    } finally {
      setSelecting(false);
    }
  };
  const searchLabel = kind === "gifs" ? "GIF" : kind === "stickers" ? "sticker" : "emoji";

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="h-[min(760px,90dvh)] max-h-[90dvh] w-[min(900px,calc(100%-24px))] max-w-none grid-rows-[auto_minmax(0,1fr)] overflow-hidden gap-0 p-0 sm:max-w-none">
      <DialogHeader className="gap-3 border-b border-border px-5 pb-4 pt-5 sm:px-6">
        <div className="flex items-start justify-between gap-5 pr-8">
          <div className="space-y-1">
            <DialogTitle className="flex items-center gap-2 text-lg"><Sticker className="size-5 text-primary" /> GIF, sticker và emoji</DialogTitle>
            <DialogDescription>Chọn emoji để thêm vào tin nhắn, hoặc chọn GIF và sticker.</DialogDescription>
          </div>
          {kind !== "emojis" && <span className="shrink-0 rounded-md bg-muted px-2.5 py-1.5 text-[10px] font-bold tracking-wide text-muted-foreground">Powered By GIPHY</span>}
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Loại nội dung">
          {([{ id: "gifs", label: "GIF", icon: WandSparkles }, { id: "stickers", label: "Sticker", icon: Sticker }, { id: "emojis", label: "Emoji", icon: Smile }] as const).map((tab) => {
            const Icon = tab.icon;
            return <button key={tab.id} type="button" role="tab" aria-selected={kind === tab.id}
              className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors ${kind === tab.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
              onClick={() => setKind(tab.id)}><Icon className="size-4" />{tab.label}</button>;
          })}
        </div>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} maxLength={50} onChange={(event) => setQuery(event.target.value)} placeholder={kind === "emojis" ? "Tìm emoji theo tên, ví dụ: bạc hà…" : `Tìm ${searchLabel}…`}
            aria-label={`Tìm ${searchLabel}`} className="h-10 rounded-xl pl-9" />
        </label>
      </DialogHeader>
      {kind === "emojis" ? <div className="min-h-0 h-full overflow-x-hidden overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5" tabIndex={0} aria-label="Danh sách emoji và sticker đã nhận" onWheel={(event) => event.stopPropagation()}>
        {filteredOwnedStickers.length > 0 && <section className="mb-5">
          <h3 className="mb-2 text-sm font-semibold">Sticker từ Creator Store của bạn</h3>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
            {filteredOwnedStickers.map((item) => {
              const previewPath = isImagePath(item.assetValue) ? item.assetValue : item.imagePath;
              return <button key={item.id} type="button" disabled={selecting} onClick={() => void chooseOwnedSticker(item)} title={item.name}
                className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-card p-2 transition hover:border-primary hover:bg-accent disabled:opacity-60">
                {previewPath && isImagePath(previewPath) ? <img src={creatorImage(previewPath)} alt="" loading="lazy" className="size-10 object-contain" />
                  : <span className="text-3xl" aria-hidden="true">{item.assetValue}</span>}
                <span className="max-w-full truncate text-center text-[10px] text-muted-foreground">{item.name}</span>
              </button>;
            })}
          </div>
        </section>}
        {filteredEmojis.length > 0 && <section>
          <h3 className="mb-2 text-sm font-semibold">Emoji phổ biến</h3>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-7 md:grid-cols-9">
            {filteredEmojis.map((item) => <button key={`${item.emoji}-${item.name}`} type="button" onClick={() => chooseEmoji(item.emoji)} title={`${item.name} · ${item.keywords}`}
              className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-card transition hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="text-3xl" aria-hidden="true">{item.emoji}</span><span className="max-w-full truncate px-1 text-center text-[10px] text-muted-foreground">{item.name}</span>
            </button>)}
          </div>
        </section>}
        {libraryLoading && <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Đang tải sticker đã nhận…</div>}
        {libraryError && <p className="mt-3 text-center text-xs text-muted-foreground">Chưa tải được sticker đã nhận. Emoji phổ biến vẫn dùng được.</p>}
        {!filteredOwnedStickers.length && !filteredEmojis.length && !libraryLoading && <div className="grid min-h-48 place-content-center text-sm text-muted-foreground">Không tìm thấy emoji hoặc sticker phù hợp.</div>}
        <p className="mt-4 text-center text-xs text-muted-foreground">Chọn emoji để thêm vào ô soạn tin nhắn, sau đó bấm Gửi.</p>
      </div> : !apiKey ? <div className="grid min-h-56 place-content-center gap-2 px-6 text-center">
        <p className="font-semibold">Cần cấu hình khóa API GIPHY</p>
        <p className="max-w-md text-sm text-muted-foreground">Tạo khóa web trên trang nhà phát triển GIPHY, thêm <code className="rounded bg-muted px-1">VITE_GIPHY_API_KEY</code> vào <code className="rounded bg-muted px-1">frontend/.env</code>, rồi khởi động lại ứng dụng.</p>
        <a className="mx-auto mt-1 text-sm font-medium text-primary underline-offset-4 hover:underline" href="https://developers.giphy.com/dashboard/" target="_blank" rel="noreferrer">Mở GIPHY Developer Dashboard</a>
      </div> : <div className="min-h-0 h-full overflow-x-hidden overflow-y-scroll overscroll-y-contain touch-pan-y p-4 sm:p-5" tabIndex={0} aria-label={`Danh sách ${searchLabel}`} onWheel={(event) => event.stopPropagation()}>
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
