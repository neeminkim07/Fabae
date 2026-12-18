import { useEffect, useState } from "react";
import { creatorImage } from "@/services/creatorService";
import { Smile } from "lucide-react";
import "./creator-asset-visual.css";

const isImagePath = (value: string) => value.startsWith("/") || /^https?:\/\//i.test(value);
const isLocalFilePath = (value: string) => /^["']?[a-z]:[\\/]/i.test(value.trim());

export default function CreatorAssetVisual({ imagePath, assetValue, name, className = "" }: {
  imagePath?: string; assetValue?: string; name: string; className?: string;
}) {
  const [failed,setFailed] = useState(false);
  useEffect(() => setFailed(false), [imagePath]);
  const fallback = assetValue && !isImagePath(assetValue) && !isLocalFilePath(assetValue) ? assetValue : "";
  const src = !failed && imagePath && isImagePath(imagePath) ? creatorImage(imagePath) : "";
  return <div className={"creator-asset-visual " + className} aria-label={name}>
    {src ? <img src={src} alt={name} onError={() => setFailed(true)} /> :
      fallback ? <span aria-label={fallback}>{fallback}</span> : <Smile className="creator-asset-placeholder" aria-hidden="true" />}
  </div>;
}
