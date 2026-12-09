import { useUserStore } from "@/stores/useUserStore";
import { useRef } from "react";
import { Button } from "../ui/button";
import { Camera } from "lucide-react";
import { toast } from "sonner";

const AvatarUploader = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { updateAvatarUrl } = useUserStore();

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
    if (file.size > 1024 * 1024) {
      toast.error("Ảnh đại diện tối đa 1 MB.");
      return;
    }

    const formData = new FormData();

    formData.append("file", file);

    await updateAvatarUrl(formData);
  };

  return (
    <>
      <Button
        size="icon"
        variant="secondary"
        onClick={handleClick}
        aria-label="Đổi ảnh đại diện"
        className="absolute -bottom-2 -right-2 size-9 rounded-full border border-border shadow-sm"
      >
        <Camera className="size-4" />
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
