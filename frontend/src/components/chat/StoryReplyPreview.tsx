import { useEffect, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { storyService } from "@/services/storyService";

export default function StoryReplyPreview({ storyId }: { storyId: string | null | undefined }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setUrl(null);
    if (storyId) void storyService.fetchImage(storyId).then((blob) => {
      objectUrl = URL.createObjectURL(blob);
      if (active) setUrl(objectUrl);
      else URL.revokeObjectURL(objectUrl);
    }).catch(() => undefined);
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [storyId]);
  return <div className="mb-2 flex items-center gap-2 rounded-lg border border-current/20 p-1.5 text-xs">
    {url ? <img src={url} alt="" className="size-10 rounded-md object-cover" />
      : <ImageIcon className="size-5 shrink-0 opacity-70" aria-hidden="true" />}
    <span className="opacity-80">{url ? "Trả lời tin" : "Trả lời tin · Ảnh có thể đã hết hạn"}</span>
  </div>;
}
