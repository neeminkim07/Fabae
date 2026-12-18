import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, ChevronDown, ChevronUp, ImagePlus, LayoutGrid, Send, Share2, SmilePlus, Trash2, UsersRound, X } from "lucide-react";
import { toast } from "sonner";
import UserAvatar from "@/components/chat/UserAvatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useFriendStore } from "@/stores/useFriendStore";
import EmojiPicker from "emoji-picker-react";
import HomePhotoShareDialog from "./HomePhotoShareDialog";
import CreatorApplyDialog from "@/components/creator/CreatorApplyDialog";
import { storyService, type StoryAudience, type StoryItem } from "@/services/storyService";

function StoryImage({ id, className = "", alt = "Ảnh đã đăng", backdrop = false }: { id: string; className?: string; alt?: string; backdrop?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const container = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    let observer: IntersectionObserver | undefined;
    setUrl(null); setFailed(false);
    const load = () => {
      void storyService.fetchImage(id).then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) setUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      }).catch(() => { if (active) setFailed(true); });
    };
    if ("IntersectionObserver" in window && container.current) {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) { observer?.disconnect(); load(); }
      }, { rootMargin: "160px" });
      observer.observe(container.current);
    } else load();
    return () => { active = false; observer?.disconnect(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [id]);
  return <span ref={container} className={`home-story-image${backdrop ? " has-backdrop" : ""}`}
    style={backdrop && url ? { backgroundImage: `url("${url}")` } : undefined}>
    {url ? <img src={url} alt={alt} className={className} draggable={false} />
      : <span className="home-empty">{failed ? "Không tải được ảnh" : "Đang tải…"}</span>}
  </span>;
}

export default function HomeStoryWorkspace({ audience, recipientIds }: { audience: StoryAudience; recipientIds: string[] }) {
  const friends = useFriendStore((state) => state.friends);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [storyFilter, setStoryFilter] = useState("all");
  const [storyFilterOpen, setStoryFilterOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [grid, setGrid] = useState(false);
  const [direction, setDirection] = useState<"up" | "down">("down");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [draft, setDraft] = useState<File | null>(null);
  const [draftUrl, setDraftUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const hovered = useRef(false);
  const lastMove = useRef(0);
  const wheelTotal = useRef(0);
  const visibleStories = storyFilter === "mine"
    ? stories.filter((item) => item.isMine)
    : storyFilter === "all"
      ? stories
      : stories.filter((item) => item.userId === storyFilter);
  const selectedFriend = friends.find((friend) => friend._id === storyFilter);
  const filterLabel = storyFilter === "mine" ? "Ảnh của tôi" : selectedFriend?.displayName ?? "Tất cả";
  useEffect(() => { if (index >= visibleStories.length) setIndex(-1); }, [index, visibleStories.length]);
  const story = visibleStories[index];
  const cameraActive = index < 0 && !grid && !draft;

  const reload = useCallback(async () => {
    try {
      const page = await storyService.list();
      setStories(page.stories);
      setCursor(page.nextCursor);
      setFailed(false);
    } catch { setFailed(true); }
    finally { setLoading(false); }
  }, []);
  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await storyService.list(cursor);
      setStories((current) => [...current, ...page.stories.filter((item) => !current.some((old) => old._id === item._id))]);
      setCursor(page.nextCursor);
    } catch { toast.error("Không tải được ảnh cũ hơn."); }
    finally { setLoadingMore(false); }
  };
  useEffect(() => {
    void reload();
    const update = () => void reload();
    window.addEventListener("fabae-stories-updated", update);
    return () => window.removeEventListener("fabae-stories-updated", update);
  }, [reload]);

  useEffect(() => {
    if (!cameraActive) return;
    let active = true;
    let stream: MediaStream | null = null;
    setCameraReady(false);
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Trình duyệt chưa hỗ trợ camera ở địa chỉ này.");
      return;
    }
    void navigator.mediaDevices.getUserMedia({ video: true, audio: false }).then((media) => {
      if (!active) { media.getTracks().forEach((track) => track.stop()); return; }
      stream = media;
      if (video.current) {
        video.current.srcObject = media;
        void video.current.play().catch(() => undefined);
      }
    }).catch(() => { if (active) setCameraError("Không mở được camera. Kiểm tra quyền camera hoặc chọn ảnh từ máy."); });
    return () => { active = false; stream?.getTracks().forEach((track) => track.stop()); };
  }, [cameraActive, cameraAttempt]);

  useEffect(() => {
    if (!draft) { setDraftUrl(null); return; }
    const url = URL.createObjectURL(draft);
    setDraftUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [draft]);

  useEffect(() => {
    if (story && !story.isMine && !story.isViewed) {
      void storyService.markViewed(story._id).catch(() => undefined);
    }
    setReply("");
    setReactionPickerOpen(false);
  }, [story?._id]);

  const move = useCallback((direction: number) => {
    if (draft || grid || !visibleStories.length) return;
    setDirection(direction > 0 ? "down" : "up");
    setIndex((current) => Math.max(-1, Math.min(visibleStories.length - 1, current + direction)));
  }, [draft, grid, visibleStories.length]);

  const selectStoryFilter = (filter: string) => {
    const nextStories = filter === "mine"
      ? stories.filter((item) => item.isMine)
      : filter === "all"
        ? stories
        : stories.filter((item) => item.userId === filter);
    setStoryFilter(filter);
    setStoryFilterOpen(false);
    setGrid(false);
    setIndex(nextStories.length ? 0 : -1);
  };

  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || draft || grid || !visibleStories.length || (index === -1 && event.deltaY < 0)) return;
      event.preventDefault();
      const now = Date.now();
      if (now - lastMove.current < 350) return;
      wheelTotal.current += event.deltaY;
      if (Math.abs(wheelTotal.current) < 45) return;
      move(wheelTotal.current > 0 ? 1 : -1);
      wheelTotal.current = 0;
      lastMove.current = now;
    };
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if ((!hovered.current && !element.contains(target)) || target.closest("input, textarea, select, [contenteditable=true]") || draft || grid) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        move(event.key === "ArrowDown" ? 1 : -1);
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => { element.removeEventListener("wheel", onWheel); window.removeEventListener("keydown", onKey); };
  }, [draft, grid, index, move, visibleStories.length]);

  const chooseFile = (file?: File) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast.error("Chọn ảnh JPEG, PNG, WebP hoặc GIF."); return;
    }
    if (file.size > 5 * 1024 * 1024) { toast.error("Ảnh tối đa 5 MB."); return; }
    setIndex(-1); setGrid(false); setDraft(file); setCaption("");
  };
  const capture = () => {
    const source = video.current;
    if (!source?.videoWidth || !source.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = source.videoWidth; canvas.height = source.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.translate(canvas.width, 0); context.scale(-1, 1);
    context.drawImage(source, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) chooseFile(new File([blob], "camera.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.9);
  };
  const publish = async () => {
    if (!draft || busy) return;
    if (audience === "selected" && !recipientIds.length) { toast.error("Chọn ít nhất một người xem ở thanh trên."); return; }
    setBusy(true);
    try {
      const created = await storyService.create(draft, audience, caption.trim(), recipientIds);
      setStories((current) => [created, ...current.filter((item) => item._id !== created._id)]);
      setStoryFilter("mine"); setDraft(null); setCaption(""); setIndex(0); setGrid(false);
      toast.success("Đã đăng ảnh.");
      window.dispatchEvent(new Event("fabae-stories-updated"));
    } catch { toast.error("Không đăng được ảnh. Kiểm tra kết nối và dịch vụ OpenCV."); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!story?.isMine || !window.confirm("Xóa ảnh này?")) return;
    try {
      await storyService.delete(story._id);
      setStories((current) => current.filter((item) => item._id !== story._id));
      setIndex(-1); setGrid(false); toast.success("Đã xóa ảnh.");
    } catch { toast.error("Không xóa được ảnh."); }
  };
  const sendReply = async (reaction?: string) => {
    const content = reaction ?? reply.trim();
    if (!story || story.isMine || !content || replyBusy) return;
    setReplyBusy(true);
    try {
      await storyService.reply(story._id, content);
      if (!reaction) setReply("");
      toast.success("Đã gửi trả lời trong chat.");
    }
    catch { toast.error("Không gửi được trả lời."); }
    finally { setReplyBusy(false); }
  };
  return <>
    <section ref={panel} className="home-panel home-photo-main" tabIndex={0}
      onMouseEnter={() => { hovered.current = true; }} onMouseLeave={() => { hovered.current = false; }}>
      <div className="home-panel-heading">
        {draft ? <h2>Xem trước</h2> : grid ? <h2>Lưới ảnh</h2> : (
          <Popover open={storyFilterOpen} onOpenChange={setStoryFilterOpen}>
            <PopoverTrigger className="home-story-filter-trigger" aria-label={`Lọc ảnh: ${filterLabel}`} aria-expanded={storyFilterOpen}>
              <span>{filterLabel}</span><ChevronDown size={16} />
            </PopoverTrigger>
            <PopoverContent align="center" side="bottom" className="home-story-filter-menu">
              <button type="button" className={`home-story-filter-option${storyFilter === "all" ? " is-selected" : ""}`} onClick={() => selectStoryFilter("all")}>
                <span className="home-story-filter-all-icon"><UsersRound size={18} /></span>
                <span><strong>Tất cả</strong><small>Ảnh của bạn và bạn bè</small></span>
                {storyFilter === "all" && <span className="home-story-filter-check">✓</span>}
              </button>
              {friends.filter((friend) => !friend.isBlocked).map((friend) => (
                <button type="button" key={friend._id} className={`home-story-filter-option${storyFilter === friend._id ? " is-selected" : ""}`} onClick={() => selectStoryFilter(friend._id)}>
                  <UserAvatar type="chat" name={friend.displayName} avatarUrl={friend.avatarUrl} />
                  <span><strong>{friend.displayName}</strong><small>@{friend.username}</small></span>
                  {storyFilter === friend._id && <span className="home-story-filter-check">✓</span>}
                </button>
              ))}
              <div className="home-story-filter-divider" />
              <button type="button" className={`home-story-filter-option home-story-filter-mine${storyFilter === "mine" ? " is-selected" : ""}`} onClick={() => selectStoryFilter("mine")}>
                <UserAvatar type="chat" name="Bạn" />
                <span><strong>Ảnh của tôi</strong><small>Xem lại ảnh bạn đã đăng</small></span>
                {storyFilter === "mine" && <span className="home-story-filter-check">✓</span>}
              </button>
            </PopoverContent>
          </Popover>
        )}
      </div>
      <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(event) => {
        chooseFile(event.target.files?.[0]); event.target.value = "";
      }} />
      {grid ? <div className="home-photo-gallery">{visibleStories.map((item, position) =>
        <button type="button" key={item._id} onClick={() => { setIndex(position); setGrid(false); }}><StoryImage id={item._id} /></button>)}
        {!visibleStories.length && <p className="home-empty">Chưa có ảnh trong mục này.</p>}</div>
        : <div className={`home-photo-view${story ? " is-story" : ""}`} data-direction={direction}>
          {draft ? draftUrl && <img src={draftUrl} alt="Ảnh xem trước" />
            : story ? <StoryImage key={story._id} id={story._id} backdrop />
              : <><video ref={video} autoPlay playsInline muted className="home-live-video" onLoadedData={() => setCameraReady(true)} />
                {cameraError && <div className="home-camera-error"><Camera size={32} /><p>{cameraError}</p>
                  <button onClick={() => setCameraAttempt((value) => value + 1)}>Thử lại</button>
                </div>}</>}
          {!draft && !grid && story && <div className="home-photo-arrows">
            <button aria-label="Ảnh mới hơn hoặc camera" onClick={() => move(-1)}><ChevronUp size={18} /></button>
            <button aria-label="Ảnh cũ hơn" disabled={index >= visibleStories.length - 1} onClick={() => move(1)}><ChevronDown size={18} /></button>
          </div>}
        </div>}
      {draft ? <div className="home-photo-compose">
        <CreatorApplyDialog file={draft} onApply={setDraft} />
        <input value={caption} maxLength={300} onChange={(event) => setCaption(event.target.value)} placeholder="Thêm chú thích…" />
        <button disabled={busy} onClick={() => void publish()}><Send size={16} /> {busy ? "Đang đăng…" : "Đăng ảnh"}</button>
        <button disabled={busy} aria-label="Hủy" onClick={() => setDraft(null)}><X size={17} /></button>
      </div> : grid ? <button className="home-option" onClick={() => setGrid(false)}>Quay lại ảnh</button>
        : story ? <div className="home-photo-details">
          <div className="home-history-meta"><UserAvatar type="chat" name={story.ownerDisplayName} avatarUrl={story.ownerAvatarUrl ?? undefined} />
            <strong>{story.isMine ? "Bạn" : story.ownerDisplayName}</strong><time>{new Date(story.createdAt).toLocaleString("vi-VN")}</time></div>
          {story.caption && <p>{story.caption}</p>}
          <div className="home-story-actions">
            <form id="home-photo-reply" className="home-story-reply" onSubmit={(event) => { event.preventDefault(); void sendReply(); }}>
              <input value={reply} maxLength={1000} disabled={story.isMine || replyBusy}
                onChange={(event) => setReply(event.target.value)} placeholder={story.isMine ? "Ảnh của bạn" : "Trả lời ảnh…"} aria-label="Trả lời ảnh" />
              <div className="home-reaction-buttons">
                {["😍", "💛", "🔥"].map((emoji) => <button key={emoji} type="button" disabled={story.isMine || replyBusy}
                  aria-label={`Thả cảm xúc ${emoji}`} onClick={() => void sendReply(emoji)}>{emoji}</button>)}
                <Popover open={reactionPickerOpen} onOpenChange={setReactionPickerOpen}>
                  <PopoverTrigger disabled={story.isMine || replyBusy} className="home-reaction-more" aria-label="Chọn thêm cảm xúc"><SmilePlus size={21} /></PopoverTrigger>
                  <PopoverContent side="top" align="end" className="w-auto gap-0 overflow-hidden p-0">
                    <EmojiPicker theme="dark" width={300} height={380} onEmojiClick={(emoji) => {
                      setReactionPickerOpen(false);
                      void sendReply(emoji.emoji);
                    }} />
                  </PopoverContent>
                </Popover>
              </div>
            </form>
            <button className="home-story-action" type="submit" form="home-photo-reply" disabled={story.isMine || !reply.trim() || replyBusy} aria-label="Gửi trả lời"><Send size={18} /></button>
            <button className="home-story-action" type="button" aria-label="Xem lưới ảnh" title="Xem lưới ảnh" onClick={() => setGrid(true)}><LayoutGrid size={19} /></button>
            <button className="home-story-action" type="button" aria-label="Chia sẻ ảnh" title="Chia sẻ ảnh" onClick={() => setShareOpen(true)}><Share2 size={19} /></button>
            {story.isMine && <button className="home-story-action" type="button" aria-label="Xóa ảnh" title="Xóa ảnh" onClick={() => void remove()}><Trash2 size={18} /></button>}
          </div>
        </div> : <div className="home-camera-controls">
          <div className="home-capture-switch" aria-label="Chụp hoặc chọn ảnh">
            <button type="button" aria-label="Chụp ảnh" title="Chụp ảnh" aria-pressed="true" disabled={!cameraReady} onClick={capture}><Camera size={19} /></button>
            <button type="button" aria-label="Chọn ảnh từ máy" title="Chọn ảnh từ máy" onClick={() => fileInput.current?.click()}><ImagePlus size={19} /></button>
          </div>
          <button className="home-history-button" type="button" disabled={!visibleStories.length} onClick={() => setIndex(0)}>Lịch sử <ChevronDown size={15} /></button>
        </div>}
    </section>
    <section className="home-panel home-recent">
      <div className="home-panel-heading"><h2>Ảnh gần đây</h2></div>
      {loading ? <p className="home-empty">Đang tải ảnh…</p> : failed ? <button className="home-option" onClick={() => void reload()}>Thử tải lại</button>
        : visibleStories.length ? <div className="home-photo-grid">{visibleStories.map((item, position) =>
          <button type="button" className="home-thumbnail" key={item._id} onClick={() => { setDraft(null); setIndex(position); setGrid(false); }}>
            <StoryImage id={item._id} /><span className="home-thumbnail-label">{item.isMine ? "Bạn" : item.ownerDisplayName}</span>
          </button>)}</div> : <p className="home-empty">Chưa có ảnh trong mục này.</p>}
      {cursor && <button className="home-option" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? "Đang tải…" : "Tải thêm ảnh cũ"}</button>}

    </section>
    <HomePhotoShareDialog storyId={story?._id ?? null} open={shareOpen} onOpenChange={setShareOpen} />
  </>;
}
