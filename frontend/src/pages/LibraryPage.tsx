import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, Bookmark, Download, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { libraryService, type LibraryDateFilter, type LibraryFilter, type LibraryItem } from "@/services/libraryService";

function LibraryThumbnail({ item, onOpen }: { item: LibraryItem; onOpen: (item: LibraryItem) => void }) {
  const container = useRef<HTMLButtonElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    const load = () => {
      void libraryService.fetchImage(item._id)
        .then((blob) => {
          objectUrl = URL.createObjectURL(blob);
          if (active) setImageUrl(objectUrl);
          else URL.revokeObjectURL(objectUrl);
        })
        .catch(() => { if (active) setFailed(true); });
    };
    const element = container.current;
    if (!element || typeof IntersectionObserver === "undefined") load();
    else {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          load();
        }
      }, { rootMargin: "160px" });
      observer.observe(element);
      return () => {
        active = false;
        observer.disconnect();
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      };
    }
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item._id]);

  return (
    <button ref={container} type="button" className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg bg-muted transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" onClick={() => onOpen(item)} aria-label="Mở ảnh trong thư viện">
      {imageUrl ? <img src={imageUrl} alt="Ảnh đã lưu" className="h-full w-full object-cover transition-transform duration-200 hover:scale-[1.02]" loading="lazy" /> : <span className="px-3 text-center text-sm text-muted-foreground">{failed ? "Không tải được ảnh" : "Đang tải ảnh…"}</span>}
    </button>
  );
}

const LibraryPage = () => {
  const uploadInput = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [dateRange, setDateRange] = useState<LibraryDateFilter>("all");
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<LibraryItem | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<LibraryItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    libraryService.list(filter, dateRange)
      .then((list) => { if (active) setItems(list); })
      .catch((error) => {
        console.error("Không tải được thư viện ảnh", error);
        if (active) toast.error("Không tải được thư viện ảnh.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filter, dateRange]);

  useEffect(() => {
    if (!selected) {
      setSelectedImageUrl(null);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    void libraryService.fetchImage(selected._id)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) setSelectedImageUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch((error) => {
        console.error("Không tải được ảnh trong thư viện", error);
        if (active) toast.error("Không tải được ảnh này.");
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selected?._id]);

  const removeItem = async (item: LibraryItem) => {
    setDeletingId(item._id);
    try {
      await libraryService.delete(item._id);
      setItems((current) => current.filter((entry) => entry._id !== item._id));
      if (selected?._id === item._id) setSelected(null);
      setPendingDelete(null);
      toast.success("Đã xóa ảnh khỏi thư viện.");
    } catch (error) {
      console.error("Không xóa được ảnh thư viện", error);
      toast.error("Không xóa được ảnh.");
    } finally {
      setDeletingId(null);
    }
  };

  const uploadImage = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      await libraryService.upload(file);
      toast.success("Đã thêm ảnh vào thư viện riêng.");
      setFilter("all");
      setDateRange("all");
      try {
        setItems(await libraryService.list("all", "all"));
      } catch (error) {
        console.error("Đã tải ảnh lên nhưng chưa làm mới được thư viện", error);
        toast.info("Ảnh đã lưu. Tải lại trang thư viện nếu ảnh chưa xuất hiện.");
      }
    } catch (error) {
      console.error("Không tải được ảnh vào thư viện", error);
      toast.error("Không tải được ảnh. Kiểm tra dịch vụ OpenCV rồi thử lại.");
    } finally {
      setUploading(false);
      if (uploadInput.current) uploadInput.current.value = "";
    }
  };

  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 md:py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-7">
        <header className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-start gap-4">
            <div className="mt-0.5 flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white shadow-sm"><Bookmark className="size-5" /></div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Thư viện ảnh</h1>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">Ảnh bạn chủ động lưu từ tin nhắn và Story. Bản sao trong thư viện vẫn còn khi nội dung gốc bị xóa hoặc hết hạn.</p>
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <input ref={uploadInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => void uploadImage(event.target.files?.[0])} />
            <Button type="button" className="flex-1 rounded-xl bg-gradient-chat text-white shadow-bubble hover:opacity-95 sm:flex-none" disabled={uploading} onClick={() => uploadInput.current?.click()}><ImagePlus className="size-4" />{uploading ? "Đang tải…" : "Thêm ảnh"}</Button>
            <Button variant="outline" className="flex-1 rounded-xl sm:flex-none" asChild><Link to="/"><ArrowLeft className="size-4" />Quay lại chat</Link></Button>
          </div>
        </header>

        <section aria-label="Bộ lọc thư viện" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Nguồn ảnh">
            {([
              { id: "all", label: "Tất cả" },
              { id: "message", label: "Tin nhắn" },
              { id: "story", label: "Story" },
              { id: "upload", label: "Tải lên riêng" },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${filter === tab.id ? "bg-gradient-chat text-white shadow-xs" : "bg-muted/70 text-muted-foreground hover:bg-accent hover:text-foreground"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5" role="group" aria-label="Thời gian lưu">
              {([
                { id: "all", label: "Mọi thời điểm" },
                { id: "7d", label: "7 ngày" },
                { id: "30d", label: "30 ngày" },
              ] as const).map((range) => (
                <button
                  key={range.id}
                  type="button"
                  aria-pressed={dateRange === range.id}
                  onClick={() => setDateRange(range.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${dateRange === range.id ? "border-primary bg-accent text-primary" : "border-border bg-background/70 text-muted-foreground hover:text-foreground"}`}
                >
                  {range.label}
                </button>
              ))}
            </div>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              {items.length} ảnh{items.length === 100 ? " · tối đa 100" : ""}
            </span>
          </div>
        </section>

        {loading && <p role="status" className="rounded-xl border border-border bg-card px-5 py-8 text-center text-sm text-muted-foreground">Đang tải thư viện…</p>}
        {!loading && items.length === 0 && <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center"><p className="text-base font-medium">Chưa có ảnh trong mục này</p><p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">Trong chat hoặc khi xem Story, nhấn <strong className="font-semibold text-foreground">Lưu ảnh</strong> để thêm ảnh vào thư viện.</p></div>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <Card key={item._id} className="overflow-hidden rounded-xl border-border bg-card shadow-sm shadow-foreground/[0.03]">
              <CardContent className="space-y-3 p-3">
                <LibraryThumbnail item={item} onOpen={setSelected} />
                <div className="flex items-start justify-between gap-2 px-1 pb-1">
                  <div className="min-w-0 text-left text-sm">
                    <p className="font-medium">{item.sourceType === "story" ? "Story" : item.sourceType === "upload" ? "Tải lên riêng" : "Tin nhắn"}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">Đã lưu {new Date(item.savedAt).toLocaleString()}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">Ảnh gốc {new Date(item.sourceCreatedAt).toLocaleDateString()}</p>
                  </div>
                  <Button type="button" size="icon-sm" variant="ghost" className="shrink-0" aria-label="Xóa ảnh khỏi thư viện" title="Xóa ảnh khỏi thư viện" onClick={() => setPendingDelete(item)}><Trash2 className="size-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="max-w-3xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.sourceType === "story" ? "Ảnh đã lưu từ Story" : selected.sourceType === "upload" ? "Ảnh riêng đã tải lên" : "Ảnh đã lưu từ tin nhắn"}</DialogTitle>
                <DialogDescription>Lưu vào thư viện lúc {new Date(selected.savedAt).toLocaleString()}</DialogDescription>
              </DialogHeader>
              <div className="flex max-h-[70vh] min-h-40 items-center justify-center rounded-lg bg-black">
                {selectedImageUrl ? <img src={selectedImageUrl} alt="Ảnh trong thư viện" className="max-h-[70vh] max-w-full object-contain" /> : <p className="p-8 text-sm text-white/70">Đang tải ảnh…</p>}
              </div>
              <div className="flex justify-between gap-2">
                {selectedImageUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => {
                      const link = document.createElement("a");
                      link.href = selectedImageUrl;
                      link.download = `fabae-library-${selected._id}.png`;
                      link.click();
                    }}
                  >
                    <Download className="size-4 text-primary" /> Tải về máy
                  </Button>
                )}
                <Button type="button" variant="destructive" className="ml-auto rounded-xl" onClick={() => { setPendingDelete(selected); setSelected(null); }}><Trash2 className="size-4" />Xóa khỏi thư viện</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(pendingDelete)} onOpenChange={(open) => { if (!open && !deletingId) setPendingDelete(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa ảnh khỏi thư viện?</DialogTitle>
            <DialogDescription>Ảnh đã lưu sẽ bị xóa vĩnh viễn khỏi thư viện của bạn. Nội dung gốc trong cuộc trò chuyện hoặc Story không bị ảnh hưởng.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={Boolean(deletingId)} onClick={() => setPendingDelete(null)}>Hủy</Button>
            <Button type="button" variant="destructive" disabled={!pendingDelete || Boolean(deletingId)} onClick={() => pendingDelete && void removeItem(pendingDelete)}>
              <Trash2 className="size-4" />{deletingId ? "Đang xóa…" : "Xóa ảnh"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
};

export default LibraryPage;
