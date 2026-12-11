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
import { useAuthStore } from "@/stores/useAuthStore";

const StorySection = () => {
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const currentUser = useAuthStore((state) => state.user);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [audience, setAudience] = useState<"friends" | "private">("friends");
  const [storyVisibility, setStoryVisibility] = useState<PrivacySettings["storyVisibility"]>("friends");
  const [caption, setCaption] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);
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

  useEffect(() => {
    const handleAvatarUpdate = (event: Event) => {
      const { userId, avatarUrl } = (event as CustomEvent<{ userId: string; avatarUrl: string }>).detail;
      setStories((current) => current.map((story) => story.userId === userId
        ? { ...story, ownerAvatarUrl: avatarUrl }
        : story));
    };
    window.addEventListener("profile-avatar-updated", handleAvatarUpdate);
    return () => window.removeEventListener("profile-avatar-updated", handleAvatarUpdate);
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
  const ownerStories = activeStory
    ? stories.filter((story) => story.userId === activeStory.userId)
      .sort((left, right) => {
        const timeDelta = Date.parse(left.createdAt) - Date.parse(right.createdAt);
        if (timeDelta) return timeDelta;
        const leftId = BigInt(left._id);
        const rightId = BigInt(right._id);
        return leftId < rightId ? -1 : leftId > rightId ? 1 : 0;
      })
    : [];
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

  const submitStories = async (selectedFiles?: FileList | File[] | null) => {
    const files = selectedFiles ? Array.from(selectedFiles) : [];
    if (!files.length) return;
    if (files.length > 10) {
      toast.error("Mỗi lần có thể đăng tối đa 10 ảnh Story.");
      return;
    }
    if (files.some((file) => file.size > 5 * 1024 * 1024)) {
      toast.error("Mỗi ảnh Story tối đa 5 MB.");
      return;
    }
    if (files.some((file) => !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type))) {
      toast.error("Chỉ hỗ trợ ảnh JPEG, PNG, WebP hoặc GIF. Hãy bỏ ảnh không hợp lệ rồi thử lại.");
      return;
    }

    setUploading(true);
    setUploadProgress({ current: 0, total: files.length });
    let uploadedCount = 0;
    const failedFiles: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        setUploadProgress({ current: index + 1, total: files.length });
        try {
          await storyService.create(file, audience, caption.trim());
          uploadedCount += 1;
        } catch (error) {
          console.error(`Không đăng được Story ${file.name}`, error);
          failedFiles.push(file.name);
        }
      }
      if (uploadedCount) {
        setCaption("");
        await loadStories();
      }
      if (failedFiles.length && uploadedCount) {
        toast.warning(`Đã đăng ${uploadedCount}/${files.length} ảnh. Không đăng được: ${failedFiles.slice(0, 2).join(", ")}${failedFiles.length > 2 ? "…" : ""}`);
      } else if (failedFiles.length) {
        toast.error(`Không đăng được ảnh${failedFiles[0] ? ` ${failedFiles[0]}` : ""}. Kiểm tra dịch vụ ảnh rồi thử lại.`);
      } else {
        toast.success(`Đã đăng ${uploadedCount} Story. Tin sẽ tự hết hạn sau 24 giờ.`);
      }
    } finally {
      setUploading(false);
      setUploadProgress(null);
      if (fileInput.current) fileInput.current.value = "";
      if (cameraInput.current) cameraInput.current.value = "";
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
      const remainingOwnStories = Math.max(0, ownerStories.length - 1);
      setStories((current) => current.filter((story) => story._id !== activeStory._id));
      setActiveStoryId(null);
      await loadStories();
      toast.success(remainingOwnStories
        ? `Đã xóa Story này. Bạn còn ${remainingOwnStories} Story khác trong 24 giờ qua.`
        : "Đã xóa Story.");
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
        <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
          <button type="button" title="Chọn tối đa 10 ảnh để đăng thành một chuỗi Story" className="flex min-w-14 flex-col items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md" onClick={() => fileInput.current?.click()} disabled={uploading}>
            <span className="flex size-11 items-center justify-center rounded-full border border-dashed border-border bg-background text-foreground">
              {uploading ? <span aria-label="Đang tải lên" role="status">…</span> : <ImagePlus className="size-5" />}
            </span>
            <span className="max-w-16 truncate">Thêm ảnh</span>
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
              <span className={`relative rounded-full border p-0.5 ${hasUnseen ? "border-primary" : "border-muted-foreground/50"}`}>
                <UserAvatar type="chat" name={latest.ownerDisplayName} avatarUrl={(latest.isMine ? currentUser?.avatarUrl : latest.ownerAvatarUrl) ?? undefined} className="size-11 border border-background" />
                {ownerItems.length > 1 && <span className="absolute -bottom-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full border border-background bg-card px-1 text-[10px] font-semibold leading-4 text-foreground">{ownerItems.length}</span>}
                </span>
                <span className="max-w-16 truncate">{latest.isMine ? "Bạn" : latest.ownerDisplayName}</span>
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <Input aria-label="Chú thích Story" disabled={uploading} maxLength={300} value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Chú thích (áp dụng cho ảnh đã chọn)" className="h-8 text-xs" />
          <select aria-label="Đối tượng xem Story" disabled={uploading} value={storyVisibility === "private" ? "private" : audience} onChange={(event) => setAudience(event.target.value as "friends" | "private")} className="h-8 rounded-md border bg-background px-1 text-xs">
            {storyVisibility === "friends" && <option value="friends">Bạn bè</option>}
            <option value="private">Chỉ mình tôi</option>
          </select>
        </div>
        {storyVisibility === "private" && <p className="text-xs text-muted-foreground">Cài đặt quyền riêng tư đang giới hạn Story ở chế độ chỉ mình tôi.</p>}
        {uploading && uploadProgress && <p className="text-xs text-muted-foreground" role="status">Đang đăng ảnh {uploadProgress.current}/{uploadProgress.total}…</p>}
        {loading && <p className="text-xs text-muted-foreground" role="status">Đang tải Story…</p>}
        {!loading && !owners.length && <p className="text-xs text-muted-foreground">Chưa có Story nào. Chia sẻ ảnh đầu tiên của bạn.</p>}
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="hidden" onChange={(event) => { const files = Array.from(event.currentTarget.files ?? []); event.currentTarget.value = ""; void submitStories(files); }} />
        <input ref={cameraInput} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void submitStories(file ? [file] : []); }} />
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
                {ownerStories.length > 1 && <div className="absolute inset-x-3 top-3 z-10 flex gap-1" role="progressbar" aria-label={`Tin ${activeIndex + 1} trên ${ownerStories.length}`} aria-valuemin={1} aria-valuemax={ownerStories.length} aria-valuenow={activeIndex + 1}>
                  {ownerStories.map((story, index) => <span key={story._id} className={`h-1 flex-1 rounded-full ${index <= activeIndex ? "bg-primary" : "bg-white/45"}`} />)}
                </div>}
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
