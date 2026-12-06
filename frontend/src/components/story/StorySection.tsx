import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Camera, Eye, ImagePlus, LockKeyhole, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { storyService, type StoryItem } from "@/services/storyService";
import UserAvatar from "@/components/chat/UserAvatar";
import { libraryService } from "@/services/libraryService";
import { privacyService, privacyUpdatedEvent, type PrivacySettings } from "@/services/privacyService";

const StorySection = () => {
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [audience, setAudience] = useState<"friends" | "private">("friends");
  const [storyVisibility, setStoryVisibility] = useState<PrivacySettings["storyVisibility"]>("friends");
  const [caption, setCaption] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const loadStories = async () => {
    try {
      setStories(await storyService.list());
    } catch (error) {
      console.error("Không tải được Story", error);
      toast.error("Không tải được danh sách Story.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStories();
    void privacyService.get().then((privacy) => {
      setStoryVisibility(privacy.storyVisibility);
      setAudience(privacy.storyVisibility);
    }).catch(() => undefined);
    const handlePrivacyUpdate = (event: Event) => {
      const privacy = (event as CustomEvent<PrivacySettings>).detail;
      setStoryVisibility(privacy.storyVisibility);
      setAudience(privacy.storyVisibility);
    };
    window.addEventListener(privacyUpdatedEvent, handlePrivacyUpdate);
    return () => window.removeEventListener(privacyUpdatedEvent, handlePrivacyUpdate);
  }, []);

  const owners = useMemo(() => {
    const grouped = new Map<string, StoryItem[]>();
    for (const story of stories) {
      const current = grouped.get(story.userId) ?? [];
      current.push(story);
      grouped.set(story.userId, current);
    }
    return [...grouped.entries()].map(([userId, items]) => ({ userId, stories: items }));
  }, [stories]);

  const activeStory = stories.find((story) => story._id === activeStoryId) ?? null;
  const ownerStories = activeStory ? stories.filter((story) => story.userId === activeStory.userId) : [];
  const activeIndex = activeStory ? ownerStories.findIndex((story) => story._id === activeStory._id) : -1;

  useEffect(() => {
    if (!activeStory) {
      setImageUrl(null);
      return;
    }
    setImageUrl(null);
    let active = true;
    let objectUrl: string | null = null;
    void storyService.fetchImage(activeStory._id)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) setImageUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch((error) => {
        console.error("Không tải được ảnh Story", error);
        if (active) toast.error("Không tải được ảnh Story này.");
      });
    if (!activeStory.isMine && !activeStory.isViewed) {
      void storyService.markViewed(activeStory._id).then(() => {
        if (active) setStories((current) => current.map((story) => story._id === activeStory._id ? { ...story, isViewed: true } : story));
      }).catch((error) => console.error("Không ghi nhận lượt xem Story", error));
    }
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [activeStory?._id]);

  const submitStory = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Hãy chọn một tệp ảnh.");
      return;
    }
    setUploading(true);
    try {
      await storyService.create(file, audience, caption.trim());
      setCaption("");
      await loadStories();
      toast.success("Đã đăng Story. Tin sẽ tự hết hạn sau 24 giờ.");
    } catch (error) {
      console.error("Không đăng được Story", error);
      toast.error("Không đăng được Story. Kiểm tra dịch vụ ảnh và thử lại.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const moveStory = (offset: number) => {
    const next = ownerStories[activeIndex + offset];
    if (next) setActiveStoryId(next._id);
    else setActiveStoryId(null);
  };

  const removeStory = async () => {
    if (!activeStory?.isMine) return;
    try {
      await storyService.delete(activeStory._id);
      setActiveStoryId(null);
      await loadStories();
      toast.success("Đã xóa Story.");
    } catch (error) {
      console.error("Không xóa được Story", error);
      toast.error("Không xóa được Story.");
    }
  };

  const saveStory = async () => {
    if (!activeStory) return;
    try {
      await libraryService.save("story", activeStory._id);
      toast.success("Đã lưu ảnh Story vào thư viện.");
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      if (status === 409) toast.info("Ảnh này đã có trong thư viện.");
      else toast.error("Không lưu được ảnh Story.");
    }
  };

  return (
    <>
      <section aria-label="Stories" className="space-y-3">
        <h2 className="text-xs font-semibold uppercase text-muted-foreground">Story · 24 giờ</h2>
        <div className="flex gap-3 overflow-x-auto pb-1">
          <button type="button" className="flex min-w-14 flex-col items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md" onClick={() => fileInput.current?.click()} disabled={uploading}>
            <span className="flex size-11 items-center justify-center rounded-full border border-dashed border-border bg-background text-foreground">
              {uploading ? <span aria-label="Đang tải lên" role="status">…</span> : <ImagePlus className="size-5" />}
            </span>
            <span className="max-w-16 truncate">Thêm tin</span>
          </button>
          <button type="button" className="flex min-w-14 flex-col items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md" onClick={() => cameraInput.current?.click()} disabled={uploading} title="Chụp ảnh hoặc chọn tệp trên thiết bị không hỗ trợ camera">
            <span className="flex size-11 items-center justify-center rounded-full border border-dashed border-border bg-background text-foreground"><Camera className="size-5" /></span>
            <span className="max-w-16 truncate">Chụp ảnh</span>
          </button>
          {owners.map(({ userId, stories: ownerItems }) => {
            const latest = ownerItems[0];
            const hasUnseen = ownerItems.some((story) => !story.isMine && !story.isViewed);
            return (
              <button key={userId} type="button" aria-label={`${latest.isMine ? "Bạn" : latest.ownerDisplayName}, ${hasUnseen ? "có tin chưa xem" : "đã xem"}`} className="flex min-w-14 flex-col items-center gap-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setActiveStoryId(latest._id)}>
                <span className={`rounded-full border p-0.5 ${hasUnseen ? "border-primary" : "border-muted-foreground/50"}`}>
                  <UserAvatar type="chat" name={latest.ownerDisplayName} avatarUrl={latest.ownerAvatarUrl ?? undefined} className="size-11 border border-background" />
                </span>
                <span className="max-w-16 truncate">{latest.isMine ? "Bạn" : latest.ownerDisplayName}</span>
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <Input aria-label="Chú thích Story" maxLength={300} value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Chú thích (tùy chọn)" className="h-8 text-xs" />
          <select aria-label="Đối tượng xem Story" value={storyVisibility === "private" ? "private" : audience} onChange={(event) => setAudience(event.target.value as "friends" | "private")} className="h-8 rounded-md border bg-background px-1 text-xs">
            {storyVisibility === "friends" && <option value="friends">Bạn bè</option>}
            <option value="private">Chỉ mình tôi</option>
          </select>
        </div>
        {storyVisibility === "private" && <p className="text-xs text-muted-foreground">Cài đặt quyền riêng tư đang giới hạn Story ở chế độ chỉ mình tôi.</p>}
        {loading && <p className="text-xs text-muted-foreground" role="status">Đang tải Story…</p>}
        {!loading && !owners.length && <p className="text-xs text-muted-foreground">Chưa có Story nào. Chia sẻ ảnh đầu tiên của bạn.</p>}
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => void submitStory(event.target.files?.[0])} />
        <input ref={cameraInput} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={(event) => void submitStory(event.target.files?.[0])} />
      </section>

      <Dialog open={Boolean(activeStory)} onOpenChange={(open) => { if (!open) setActiveStoryId(null); }}>
        <DialogContent className="max-w-2xl">
          {activeStory && (
            <>
              <DialogHeader>
                <DialogTitle>{activeStory.ownerDisplayName}</DialogTitle>
                <DialogDescription className="flex items-center gap-2">
                  {new Date(activeStory.createdAt).toLocaleString()} · Hết hạn {new Date(activeStory.expiresAt).toLocaleString()}
                  {activeStory.isMine && <><Eye className="ml-2 size-3" />{activeStory.viewCount} lượt xem</>}
                </DialogDescription>
              </DialogHeader>
              <div className="relative flex min-h-48 items-center justify-center overflow-hidden rounded-lg bg-black">
                {imageUrl ? <img src={imageUrl} alt={`Story của ${activeStory.ownerDisplayName}`} className="max-h-[65vh] w-full object-contain" /> : <p className="p-12 text-sm text-white/80" role="status">Đang tải ảnh…</p>}
                {activeStory.caption && <p className="absolute inset-x-0 bottom-0 bg-black/75 px-5 py-3 text-center text-white">{activeStory.caption}</p>}
              </div>
              <div className="flex items-center justify-between gap-2">
                <Button type="button" variant="outline" size="sm" disabled={activeIndex <= 0} onClick={() => moveStory(-1)}>Tin trước</Button>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {!activeStory.isMine && activeStory.audience === "friends" && <><LockKeyhole className="size-3" />Bạn bè</>}
                  <Button type="button" size="sm" variant="outline" onClick={() => void saveStory()}><Bookmark className="size-4" />Lưu ảnh</Button>
                  {activeStory.isMine && <Button type="button" size="sm" variant="destructive" onClick={() => void removeStory()}><Trash2 className="size-4" />Xóa tin</Button>}
                </div>
                <Button type="button" variant="outline" size="sm" disabled={activeIndex < 0 || activeIndex >= ownerStories.length - 1} onClick={() => moveStory(1)}>Tin tiếp</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default StorySection;
