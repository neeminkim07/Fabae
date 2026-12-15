import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Camera, ChevronLeft, ChevronRight, Eye, ImagePlus, LockKeyhole, Plus, Sparkles, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { storyService, type StoryItem } from "@/services/storyService";
import UserAvatar from "@/components/chat/UserAvatar";
import { libraryService } from "@/services/libraryService";
import { privacyService, privacyUpdatedEvent, type PrivacySettings } from "@/services/privacyService";
import { useAuthStore } from "@/stores/useAuthStore";

type PendingDraftFile = {
  file: File;
  previewUrl: string;
};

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
  const [draftFiles, setDraftFiles] = useState<PendingDraftFile[]>([]);
  const [draftIndex, setDraftIndex] = useState(0);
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

  // Clean up draft object URLs on unmount
  useEffect(() => {
    return () => {
      draftFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [draftFiles]);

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

  const stageDraftFiles = (selectedFiles?: FileList | File[] | null, append = false) => {
    const incoming = selectedFiles ? Array.from(selectedFiles) : [];
    if (!incoming.length) return;
    if (incoming.some((file) => file.size > 5 * 1024 * 1024)) {
      toast.error("Mỗi ảnh Story tối đa 5 MB.");
      return;
    }
    if (incoming.some((file) => !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type))) {
      toast.error("Chỉ hỗ trợ ảnh JPEG, PNG, WebP hoặc GIF. Hãy bỏ ảnh không hợp lệ rồi thử lại.");
      return;
    }

    const base = append ? draftFiles : [];
    if (base.length + incoming.length > 10) {
      toast.error("Mỗi lần có thể đăng tối đa 10 ảnh Story.");
      return;
    }
    if (!append) {
      draftFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      setCaption("");
      setDraftIndex(0);
    }
    const nextDrafts = [
      ...base,
      ...incoming.map((file) => ({ file, previewUrl: URL.createObjectURL(file) })),
    ];
    setDraftFiles(nextDrafts);
  };

  const clearDrafts = () => {
    draftFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setDraftFiles([]);
    setDraftIndex(0);
    setCaption("");
  };

  const removeDraftAt = (indexToRemove: number) => {
    setDraftFiles((current) => {
      const removed = current[indexToRemove];
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      const next = current.filter((_, index) => index !== indexToRemove);
      setDraftIndex((prev) => Math.max(0, Math.min(prev, next.length - 1)));
      return next;
    });
  };

  const submitDraftStories = async () => {
    if (!draftFiles.length) return;
    setUploading(true);
    setUploadProgress({ current: 0, total: draftFiles.length });
    let uploadedCount = 0;
    const failedFiles: string[] = [];
    try {
      for (const [index, { file }] of draftFiles.entries()) {
        setUploadProgress({ current: index + 1, total: draftFiles.length });
        try {
          await storyService.create(file, storyVisibility === "private" ? "private" : audience, caption.trim());
          uploadedCount += 1;
        } catch (error) {
          console.error(`Không đăng được Story ${file.name}`, error);
          failedFiles.push(file.name);
        }
      }
      if (uploadedCount) {
        clearDrafts();
        await loadStories();
      }
      if (failedFiles.length && uploadedCount) {
        toast.warning(`Đã đăng ${uploadedCount}/${draftFiles.length} ảnh. Không đăng được: ${failedFiles.slice(0, 2).join(", ")}${failedFiles.length > 2 ? "…" : ""}`);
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

  const currentDraft = draftFiles[draftIndex] ?? null;

  return (
    <>
      <section aria-label="Stories" className="space-y-2">
        <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
          <button
            type="button"
            title="Chọn tối đa 10 ảnh để đăng thành một chuỗi Story"
            className="group flex min-w-14 flex-col items-center gap-1 rounded-lg text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
          >
            <span className="relative flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-rose-400 via-pink-500 to-amber-400 p-[2px] shadow-xs transition-transform group-hover:scale-105">
              <span className="flex size-full items-center justify-center rounded-full bg-card text-rose-500">
                <ImagePlus className="size-4" />
              </span>
              <span className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full border border-card bg-primary text-white">
                <Plus className="size-2.5 stroke-[3]" />
              </span>
            </span>
            <span className="max-w-16 truncate font-medium">Thêm ảnh</span>
          </button>

          <button
            type="button"
            className="group flex min-w-14 flex-col items-center gap-1 rounded-lg text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => cameraInput.current?.click()}
            disabled={uploading}
            title="Chụp ảnh hoặc chọn tệp trên thiết bị không hỗ trợ camera"
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-indigo-500 p-[2px] shadow-xs transition-transform group-hover:scale-105">
              <span className="flex size-full items-center justify-center rounded-full bg-card text-sky-600 dark:text-sky-400">
                <Camera className="size-4" />
              </span>
            </span>
            <span className="max-w-16 truncate font-medium">Chụp ảnh</span>
          </button>

          {owners.map(({ userId, stories: ownerItems }) => {
            const latest = ownerItems[0];
            const hasUnseen = ownerItems.some((story) => !story.isMine && !story.isViewed);
            return (
              <button
                key={userId}
                type="button"
                aria-label={`${latest.isMine ? "Bạn" : latest.ownerDisplayName}, ${hasUnseen ? "có tin chưa xem" : "đã xem"}`}
                className="group flex min-w-14 flex-col items-center gap-1 rounded-lg text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setActiveStoryId(latest._id)}
              >
                <span className={`relative rounded-full p-[2.5px] transition-transform group-hover:scale-105 ${hasUnseen ? "story-ring-unseen shadow-xs" : "bg-border"}`}>
                  <UserAvatar
                    type="chat"
                    name={latest.ownerDisplayName}
                    avatarUrl={(latest.isMine ? currentUser?.avatarUrl : latest.ownerAvatarUrl) ?? undefined}
                    className="size-10 border-2 border-card"
                  />
                  {ownerItems.length > 1 && (
                    <span className="absolute -bottom-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full border-2 border-card bg-primary px-1 text-[10px] font-bold leading-4 text-white">
                      {ownerItems.length}
                    </span>
                  )}
                </span>
                <span className="max-w-16 truncate font-medium">{latest.isMine ? "Bạn" : latest.ownerDisplayName}</span>
              </button>
            );
          })}
        </div>

        {loading && <p className="px-1 text-xs text-muted-foreground" role="status">Đang tải Story…</p>}
        {!loading && !owners.length && (
          <p className="px-1 text-[11px] text-muted-foreground">Chưa có Story nào. Bấm Thêm ảnh hoặc Chụp ảnh để chia sẻ.</p>
        )}

        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            stageDraftFiles(files, draftFiles.length > 0);
          }}
        />
        <input
          ref={cameraInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="hidden"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            stageDraftFiles(file ? [file] : [], draftFiles.length > 0);
          }}
        />
      </section>

      {/* Story Composer Dialog */}
      <Dialog open={draftFiles.length > 0} onOpenChange={(open) => { if (!open && !uploading) clearDrafts(); }}>
        <DialogContent className="max-w-lg rounded-2xl p-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="flex size-8 items-center justify-center rounded-xl bg-gradient-primary text-white">
                <Sparkles className="size-4" />
              </span>
              Đăng Story · 24 giờ
            </DialogTitle>
            <DialogDescription>
              Xem trước ảnh, thêm chú thích và chọn đối tượng xem trước khi chia sẻ.
            </DialogDescription>
          </DialogHeader>

          {currentDraft && (
            <div className="space-y-4">
              <div className="relative flex h-64 items-center justify-center overflow-hidden rounded-2xl bg-black/90">
                <img src={currentDraft.previewUrl} alt="Xem trước Story" className="max-h-full max-w-full object-contain" />
                {caption.trim() && (
                  <p className="absolute inset-x-3 bottom-3 rounded-xl bg-black/65 px-3 py-2 text-center text-sm text-white backdrop-blur-xs">
                    {caption}
                  </p>
                )}
              </div>

              {/* Thumbnail strip */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {draftFiles.map((item, idx) => (
                  <div key={`${item.file.name}-${idx}`} className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setDraftIndex(idx)}
                      className={`size-14 overflow-hidden rounded-xl border-2 transition-all ${idx === draftIndex ? "border-primary ring-2 ring-primary/30" : "border-border opacity-75 hover:opacity-100"}`}
                    >
                      <img src={item.previewUrl} alt="" className="size-full object-cover" />
                    </button>
                    <button
                      type="button"
                      aria-label="Xóa ảnh này"
                      disabled={uploading}
                      onClick={() => removeDraftAt(idx)}
                      className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-destructive text-white shadow-xs"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
                {draftFiles.length < 10 && (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInput.current?.click()}
                    className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-primary/50 bg-accent/50 text-xs text-primary hover:bg-accent"
                    title="Thêm ảnh khác"
                  >
                    <Plus className="size-4" />
                  </button>
                )}
              </div>

              <Input
                aria-label="Chú thích Story"
                disabled={uploading}
                maxLength={300}
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
                placeholder="Viết chú thích cho Story của bạn…"
                className="h-10 rounded-xl"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {storyVisibility === "friends" && (
                    <Button
                      type="button"
                      size="sm"
                      variant={audience === "friends" ? "default" : "outline"}
                      className="rounded-full text-xs"
                      disabled={uploading}
                      onClick={() => setAudience("friends")}
                    >
                      <Users className="size-3.5" /> Bạn bè
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant={storyVisibility === "private" || audience === "private" ? "default" : "outline"}
                    className="rounded-full text-xs"
                    disabled={uploading}
                    onClick={() => setAudience("private")}
                  >
                    <LockKeyhole className="size-3.5" /> Chỉ mình tôi
                  </Button>
                </div>
                {uploading && uploadProgress && (
                  <span className="text-xs font-medium text-primary" role="status">
                    Đang đăng {uploadProgress.current}/{uploadProgress.total}…
                  </span>
                )}
              </div>
              {storyVisibility === "private" && (
                <p className="text-xs text-muted-foreground">Cài đặt quyền riêng tư đang giới hạn Story ở chế độ chỉ mình tôi.</p>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" className="rounded-xl" disabled={uploading} onClick={clearDrafts}>
              Hủy
            </Button>
            <Button
              type="button"
              disabled={uploading || draftFiles.length === 0}
              onClick={() => void submitDraftStories()}
              className="rounded-xl bg-gradient-chat text-white shadow-bubble hover:opacity-95"
            >
              {uploading ? "Đang đăng…" : `Đăng ${draftFiles.length} Story`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Story Viewer Dialog */}
      <Dialog open={Boolean(activeStory)} onOpenChange={(open) => { if (!open) setActiveStoryId(null); }}>
        <DialogContent
          className="max-w-2xl overflow-hidden rounded-2xl p-4 sm:p-5"
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" && activeIndex > 0) moveStory(-1);
            if (event.key === "ArrowRight" && activeIndex >= 0 && activeIndex < ownerStories.length - 1) moveStory(1);
          }}
        >
          {activeStory && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <UserAvatar
                    type="sidebar"
                    name={activeStory.ownerDisplayName}
                    avatarUrl={(activeStory.isMine ? currentUser?.avatarUrl : activeStory.ownerAvatarUrl) ?? undefined}
                  />
                  <div>
                    <DialogTitle className="text-base">{activeStory.ownerDisplayName}</DialogTitle>
                    <DialogDescription className="flex flex-wrap items-center gap-2 text-xs">
                      <span>{new Date(activeStory.createdAt).toLocaleString("vi-VN")}</span>
                      <span>· Hết hạn {new Date(activeStory.expiresAt).toLocaleString("vi-VN")}</span>
                      {activeStory.isMine && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 font-medium text-accent-foreground">
                          <Eye className="size-3" /> {activeStory.viewCount} lượt xem
                        </span>
                      )}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <div className="relative flex min-h-64 items-center justify-center overflow-hidden rounded-2xl bg-black">
                {ownerStories.length > 1 && (
                  <div
                    className="absolute inset-x-3 top-3 z-10 flex gap-1.5"
                    role="progressbar"
                    aria-label={`Tin ${activeIndex + 1} trên ${ownerStories.length}`}
                    aria-valuemin={1}
                    aria-valuemax={ownerStories.length}
                    aria-valuenow={activeIndex + 1}
                  >
                    {ownerStories.map((story, index) => (
                      <span
                        key={story._id}
                        className={`h-1 flex-1 rounded-full transition-colors ${index <= activeIndex ? "bg-white" : "bg-white/35"}`}
                      />
                    ))}
                  </div>
                )}

                {activeIndex > 0 && (
                  <button
                    type="button"
                    aria-label="Tin trước"
                    onClick={() => moveStory(-1)}
                    className="absolute left-2.5 top-1/2 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs transition hover:bg-black/75"
                  >
                    <ChevronLeft className="size-5" />
                  </button>
                )}

                {activeIndex >= 0 && activeIndex < ownerStories.length - 1 && (
                  <button
                    type="button"
                    aria-label="Tin tiếp"
                    onClick={() => moveStory(1)}
                    className="absolute right-2.5 top-1/2 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs transition hover:bg-black/75"
                  >
                    <ChevronRight className="size-5" />
                  </button>
                )}

                {imageUrl
                  ? <img src={imageUrl} alt={`Story của ${activeStory.ownerDisplayName}`} className="max-h-[65vh] w-full object-contain" />
                  : <p className="p-12 text-sm text-white/80" role="status">Đang tải ảnh…</p>}
                {activeStory.caption && (
                  <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/60 to-transparent px-5 pb-4 pt-8 text-center text-sm text-white">
                    {activeStory.caption}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {!activeStory.isMine && activeStory.audience === "friends" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1">
                      <LockKeyhole className="size-3" /> Bạn bè
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" variant="outline" className="rounded-xl" onClick={() => void saveStory()}>
                    <Bookmark className="size-4 text-amber-500" /> Lưu ảnh
                  </Button>
                  {activeStory.isMine && (
                    <Button type="button" size="sm" variant="destructive" className="rounded-xl" onClick={() => void removeStory()}>
                      <Trash2 className="size-4" /> Xóa tin
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default StorySection;
