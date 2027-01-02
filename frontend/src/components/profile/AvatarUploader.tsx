import { useUserStore } from "@/stores/useUserStore";
import { useRef, useState } from "react";
import { Button } from "../ui/button";
import { Camera, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

const AvatarUploader = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { updateAvatarUrl } = useUserStore();
  const [uploading, setUploading] = useState(false);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) {
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast.error("Chỉ hỗ trợ ảnh JPEG, PNG, WebP hoặc GIF.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh đại diện tối đa 5 MB.");
      return;
    }

    const formData = new FormData();

    formData.append("file", file);

    setUploading(true);
    try {
      await updateAvatarUrl(formData);
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <Button
        size="icon"
        variant="secondary"
        onClick={handleClick}
        disabled={uploading}
        aria-label={uploading ? "Đang cập nhật ảnh đại diện" : "Đổi ảnh đại diện"}
        className="absolute -bottom-2 -right-2 size-9 rounded-full border border-border shadow-sm"
      >
        {uploading ? <LoaderCircle className="size-4 animate-spin" /> : <Camera className="size-4" />}
      </Button>

      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        hidden
        ref={fileInputRef}
        onChange={handleUpload}
      />
    </>
  );
};

export default AvatarUploader;
