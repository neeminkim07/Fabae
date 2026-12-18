import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { creatorService, creatorError, creatorImage, type OwnedProduct } from "@/services/creatorService";

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve,reject) => {
  const image = new Image(); image.crossOrigin = "anonymous";
  image.onload = () => resolve(image); image.onerror = reject; image.src = src;
});
const isImage = (value: string) => /^(\/|https?:\/\/)/i.test(value);
const filters: Record<string,string> = { warm: "sepia(0.3) saturate(1.2)", mono: "grayscale(1)", vivid: "saturate(1.8) contrast(1.1)" };
async function compose(file: File, product: OwnedProduct): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const scale = Math.min(1,2048 / Math.max(image.naturalWidth,image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth*scale); canvas.height = Math.round(image.naturalHeight*scale);
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Không mở được trình chỉnh ảnh");
    const { width,height } = canvas;
    if (product.kind === "effect") {
      const filter = filters[product.assetValue]; if (!filter) throw new Error("Hiệu ứng chưa được hỗ trợ");
      ctx.filter = filter;
    }
    ctx.drawImage(image,0,0,width,height); ctx.filter = "none";
    if (product.kind === "frame" || product.kind === "story" || (product.kind === "sticker" && isImage(product.assetValue))) {
      const overlay = await loadImage(creatorImage(product.assetValue));
      if (product.kind === "sticker") {
        const size = Math.min(width,height)*0.28;
        const ratio = Math.min(size/overlay.naturalWidth,size/overlay.naturalHeight);
        const w = overlay.naturalWidth*ratio, h = overlay.naturalHeight*ratio;
        ctx.drawImage(overlay,(width-w)/2,(height-h)/2,w,h);
      } else ctx.drawImage(overlay,0,0,width,height);
    } else if (product.kind === "sticker") {
      ctx.font = Math.round(Math.min(width,height)*0.24) + "px Segoe UI Emoji, Apple Color Emoji, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(product.assetValue,width/2,height/2);
    }
    const blob = await new Promise<Blob>((resolve,reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Không xuất được ảnh")), "image/jpeg",0.9));
    return new File([blob],file.name.replace(/\.[^.]+$/,"") + "_creator.jpg",{ type: "image/jpeg" });
  } finally { URL.revokeObjectURL(url); }
}
export default function CreatorApplyDialog({ file, onApply }: { file: File; onApply: (file: File) => void }) {
  const [open,setOpen] = useState(false);
  const [items,setItems] = useState<OwnedProduct[]>([]);
  const [busy,setBusy] = useState(false);
  const show = () => { setOpen(true); void creatorService.library().then(setItems).catch((e) => toast.error(creatorError(e))); };
  const apply = async (p: OwnedProduct) => {
    setBusy(true);
    try { const result = await compose(file,p); onApply(result); setOpen(false); toast.success("Đã áp dụng " + p.name); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Không áp dụng được tài nguyên"); }
    finally { setBusy(false); }
  };
  return <>
    <Button type="button" size="sm" variant="outline" onClick={show}>Tài nguyên Creator</Button>
    <Dialog open={open} onOpenChange={(v) => { if (!busy) setOpen(v); }}><DialogContent>
      <DialogHeader><DialogTitle>Tài nguyên của tôi</DialogTitle><DialogDescription>Chọn tài nguyên để ghép vào ảnh hiện tại.</DialogDescription></DialogHeader>
      {!items.length ? <p className="text-sm text-muted-foreground">Chưa có tài nguyên. Hãy nhận tài nguyên trong Creator Store.</p> :
        <div className="max-h-72 space-y-2 overflow-auto">{items.map((p) => <Button key={p.id} variant="outline" className="w-full justify-start" disabled={busy} onClick={() => void apply(p)}>
          {p.name} · {p.categoryName}</Button>)}</div>}
    </DialogContent></Dialog>
  </>;
}
