import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Bookmark, ImagePlus, Trash2 } from "lucide-react";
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
    <button ref={container} type="button" className="flex h-48 w-full items-center justify-center overflow-hidden rounded-md bg-muted" onClick={() => onOpen(item)} aria-label="Mở ảnh trong thư viện">
      {imageUrl ? <img src={imageUrl} alt="Ảnh đã lưu" className="h-full w-full object-cover" loading="lazy" /> : <span className="px-3 text-xs text-muted-foreground">{failed ? "Không tải được ảnh" : "Đang tải ảnh…"}</span>}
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
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Bookmark className="size-6 text-primary" />
            <div>
              <h1 className="text-2xl font-semibold">Thư viện ảnh</h1>
              <p className="text-sm text-muted-foreground">Ảnh bạn chủ động lưu từ tin nhắn và Story. Bản sao trong thư viện không mất khi nội dung gốc bị xóa hoặc hết hạn.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <input ref={uploadInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => void uploadImage(event.target.files?.[0])} />
            <Button type="button" disabled={uploading} onClick={() => uploadInput.current?.click()}><ImagePlus className="size-4" />{uploading ? "Đang tải…" : "Thêm ảnh"}</Button>
            <Button variant="outline" asChild><Link to="/">Quay lại chat</Link></Button>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            Nguồn ảnh
            <select className="h-9 rounded-md border bg-background px-3" value={filter} onChange={(event) => setFilter(event.target.value as LibraryFilter)}>
              <option value="all">Tất cả</option>
              <option value="message">Tin nhắn</option>
              <option value="story">Story</option>
              <option value="upload">Ảnh tải lên</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            Ngày lưu
            <select className="h-9 rounded-md border bg-background px-3" value={dateRange} onChange={(event) => setDateRange(event.target.value as LibraryDateFilter)}>
              <option value="all">Mọi thời điểm</option>
              <option value="7d">7 ngày gần đây</option>
              <option value="30d">30 ngày gần đây</option>
            </select>
          </label>
          <span className="text-muted-foreground">{items.length} ảnh{items.length === 100 ? " · đang hiển thị tối đa 100 ảnh" : ""}</span>
        </div>

        {loading && <p className="text-sm text-muted-foreground">Đang tải thư viện…</p>}
        {!loading && items.length === 0 && <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">Chưa có ảnh. Trong chat hoặc khi xem Story, nhấn <strong>Lưu ảnh</strong> để thêm ảnh vào đây.</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((item) => (
            <Card key={item._id} className="overflow-hidden">
              <CardContent className="space-y-2 p-2">
                <LibraryThumbnail item={item} onOpen={setSelected} />
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="min-w-0 text-left text-xs">
                    <p className="font-medium">{item.sourceType === "story" ? "Story" : item.sourceType === "upload" ? "Tải lên riêng" : "Tin nhắn"}</p>
                    <p className="truncate text-muted-foreground">Lưu lúc {new Date(item.savedAt).toLocaleString()}</p>
                  </div>
                  <Button type="button" size="icon-sm" variant="ghost" aria-label="Xóa ảnh khỏi thư viện" title="Xóa ảnh khỏi thư viện" onClick={() => setPendingDelete(item)}><Trash2 className="size-4" /></Button>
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
              <div className="flex justify-end">
                <Button type="button" variant="destructive" onClick={() => { setPendingDelete(selected); setSelected(null); }}><Trash2 className="size-4" />Xóa khỏi thư viện</Button>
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
