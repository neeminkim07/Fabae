import { useEffect, useRef, useState } from "react";
import { Bookmark, Download, ImagePlus, Images, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { libraryService, type LibraryDateFilter, type LibraryFilter, type LibraryItem } from "@/services/libraryService";
import "./home-dashboard.css";
import "./library-page.css";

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
    <main className="home-dashboard library-page text-foreground">
      <div className="library-content">
        <header className="library-hero">
          <div className="library-hero-copy">
            <span className="library-hero-icon"><Bookmark className="size-5" /></span>
            <div>
              <p className="library-eyebrow">KHOẢNH KHẮC CỦA BẠN</p>
              <h1>Thư viện ảnh</h1>
              <p>Những bức ảnh bạn đã lưu từ tin nhắn, ảnh chia sẻ và ảnh tải lên — tất cả ở cùng một nơi.</p>
            </div>
          </div>
          <div className="library-hero-actions">
            <input ref={uploadInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => void uploadImage(event.target.files?.[0])} />
            <Button type="button" className="library-upload-button" disabled={uploading} onClick={() => uploadInput.current?.click()}><ImagePlus className="size-4" />{uploading ? "Đang tải ảnh…" : "Tải ảnh lên"}</Button>
          </div>
        </header>

        <section aria-label="Bộ lọc thư viện" className="library-toolbar">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Nguồn ảnh">
            {([
              { id: "all", label: "Tất cả" },
              { id: "message", label: "Tin nhắn" },
              { id: "story", label: "Ảnh chia sẻ" },
              { id: "upload", label: "Tải lên riêng" },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`library-filter ${filter === tab.id ? "is-active" : ""}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="library-toolbar-right">
            <div className="library-date-filters" role="group" aria-label="Thời gian lưu">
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
                  className={`library-date-filter ${dateRange === range.id ? "is-active" : ""}`}
                >
                  {range.label}
                </button>
              ))}
            </div>
            <span className="library-count">
              <Images size={15} />{items.length} ảnh{items.length === 100 ? " · tối đa 100" : ""}
            </span>
          </div>
        </section>

        {loading && <div role="status" className="library-empty library-loading"><span className="library-empty-icon"><Images /></span><p>Đang tải thư viện ảnh…</p></div>}
        {!loading && items.length === 0 && <div className="library-empty">
          <span className="library-empty-icon"><Images /></span>
          <h2>{filter === "all" ? "Thư viện đang chờ ảnh đầu tiên" : "Chưa có ảnh trong mục này"}</h2>
          <p>{filter === "all" ? <>Tải ảnh từ thiết bị lên, hoặc trong cuộc trò chuyện chọn <strong>Lưu ảnh</strong> để giữ lại khoảnh khắc bạn thích.</> : "Thử chọn bộ lọc khác hoặc thêm ảnh mới vào thư viện."}</p>
          <Button type="button" className="library-upload-button" disabled={uploading} onClick={() => uploadInput.current?.click()}><ImagePlus className="size-4" />{uploading ? "Đang tải ảnh…" : "Chọn ảnh từ thiết bị"}</Button>
          <span className="library-empty-hint">Hỗ trợ JPG, PNG, WEBP và GIF</span>
        </div>}
        {!loading && items.length > 0 && <div className="library-photo-grid">
          {items.map((item) => (
            <Card key={item._id} className="library-photo-card">
              <CardContent className="library-photo-content">
                <div className="library-photo-preview"><LibraryThumbnail item={item} onOpen={setSelected} /></div>
                <div className="library-photo-meta">
                  <div className="min-w-0 text-left">
                    <p className="library-source-label">{item.sourceType === "story" ? "Ảnh chia sẻ" : item.sourceType === "upload" ? "Tải lên riêng" : "Từ tin nhắn"}</p>
                    <p className="library-photo-date">Đã lưu {new Date(item.savedAt).toLocaleDateString("vi-VN", { day: "numeric", month: "short", year: "numeric" })}</p>
                  </div>
                  <Button type="button" size="icon-sm" variant="ghost" className="shrink-0" aria-label="Xóa ảnh khỏi thư viện" title="Xóa ảnh khỏi thư viện" onClick={() => setPendingDelete(item)}><Trash2 className="size-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>}
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="max-w-3xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.sourceType === "story" ? "Ảnh đã lưu trước đây" : selected.sourceType === "upload" ? "Ảnh riêng đã tải lên" : "Ảnh đã lưu từ tin nhắn"}</DialogTitle>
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
            <DialogDescription>Ảnh đã lưu sẽ bị xóa vĩnh viễn khỏi thư viện của bạn. Nội dung gốc trong cuộc trò chuyện không bị ảnh hưởng.</DialogDescription>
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
