import { useAuthStore } from "@/stores/useAuthStore";
import type { Conversation } from "@/types/chat";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "../ui/button";
import { Eraser, ImagePlus, LoaderCircle, Pencil, Send, SlidersHorizontal, Sticker, Smile, ThumbsUp, WandSparkles, X } from "lucide-react";
import { Input } from "../ui/input";
import EmojiPicker from "./EmojiPicker";
import { useChatStore } from "@/stores/useChatStore";
import { toast } from "sonner";
import axios from "axios";
import { chatService } from "@/services/chatService";
import { useMessageReplyStore } from "@/stores/useMessageReplyStore";
import GiphyPickerDialog from "./GiphyPickerDialog";
import CreatorApplyDialog from "@/components/creator/CreatorApplyDialog";

const imageFilterOperations = [
  { value: "grayscale", label: "Ảnh xám" },
  { value: "gaussian_blur", label: "Làm mịn Gaussian" },
  { value: "bilateral_blur", label: "Làm mịn, giữ biên" },
  { value: "sharpen", label: "Làm nét" },
  { value: "brightness_contrast", label: "Chỉnh sáng, tương phản, màu" },
] as const;

const imageAnalysisOperations = [
  { value: "hsv_value", label: "Kênh V của HSV" },
  { value: "histogram", label: "Histogram ảnh xám" },
  { value: "otsu_threshold", label: "Phân ngưỡng Otsu" },
  { value: "morph_erosion", label: "Hình thái học: co (erosion)" },
  { value: "morph_dilation", label: "Hình thái học: giãn (dilation)" },
  { value: "morph_opening", label: "Hình thái học: mở (opening)" },
  { value: "morph_closing", label: "Hình thái học: đóng (closing)" },
  { value: "canny_edges", label: "Tìm biên Canny" },
  { value: "contours", label: "Vẽ contour" },
] as const;

const imageTransformOperations = [
  { value: "crop", label: "Cắt vùng đã chọn" },
  { value: "blur_brush", label: "Cọ làm mờ vùng" },
  { value: "text", label: "Thêm chữ" },
  { value: "emoji", label: "Thêm emoji/sticker" },
  { value: "draw", label: "Vẽ bằng bút" },
  { value: "rotate_left", label: "Xoay trái 90°" },
  { value: "rotate_right", label: "Xoay phải 90°" },
  { value: "flip_horizontal", label: "Lật ngang" },
  { value: "flip_vertical", label: "Lật dọc" },
] as const;

type ImageOperation =
  | (typeof imageFilterOperations)[number]["value"]
  | (typeof imageAnalysisOperations)[number]["value"]
  | (typeof imageTransformOperations)[number]["value"]
  | "original";

type ImagePoint = { x: number; y: number };
type ImageStroke = { points: ImagePoint[]; color: string; widthRatio: number; mode: "pen" | "eraser" | "blur" | "blur_eraser" };
type ImageTextOverlay = { text: string; color: string; size: number; x: number; y: number };
type ImageEmojiOverlay = { emoji: string; size: number; x: number; y: number };

const operationDescriptions: Partial<Record<ImageOperation, string>> = {
  text: "Nhập chữ rồi kéo chữ trên ảnh để đặt vị trí.",
  emoji: "Chọn emoji rồi kéo sticker trên ảnh để đặt vị trí.",
  draw: "Dùng bút để vẽ hoặc tẩy các nét trong bản nháp; OpenCV ghép nét khi áp dụng.",
  blur_brush: "Tô lên vùng cần làm mờ; vùng đã tô được xử lý bằng GaussianBlur trong OpenCV.",
  hsv_value: "Chuyển ảnh sang HSV và hiển thị kênh V (độ sáng).",
  histogram: "Tính và vẽ histogram mức xám bằng cv2.calcHist.",
  otsu_threshold: "Tự chọn ngưỡng từ histogram để tạo ảnh nhị phân.",
  morph_erosion: "Otsu tạo ảnh nhị phân, rồi erosion làm co vùng trắng bằng kernel 3×3.",
  morph_dilation: "Otsu tạo ảnh nhị phân, rồi dilation làm giãn vùng trắng bằng kernel 3×3.",
  morph_opening: "Opening = erosion rồi dilation; thường loại bỏ nhiễu trắng nhỏ.",
  morph_closing: "Closing = dilation rồi erosion; thường lấp khe trắng nhỏ.",
  brightness_contrast: "Đổi độ sáng/tương phản và nhân kênh S trong HSV để tăng hoặc giảm độ rực màu.",
  canny_edges: "Làm trơn Gaussian rồi phát hiện biên bằng Canny (100, 200).",
  contours: "Tìm contour từ biên Canny và vẽ đường bao lên ảnh gốc.",
};

const MessageInput = ({ selectedConvo }: { selectedConvo: Conversation }) => {
  const { user } = useAuthStore();
  const { sendDirectMessage, sendGroupMessage } = useChatStore();
  const { reply, setReply } = useMessageReplyStore();
  const activeReply = reply?.conversationId === selectedConvo._id ? reply : null;
  useEffect(() => {
    const current = useMessageReplyStore.getState().reply;
    if (current && current.conversationId !== selectedConvo._id) setReply(null);
  }, [selectedConvo._id, setReply]);
  const [value, setValue] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageExpirySeconds, setImageExpirySeconds] = useState<number | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [processedFile, setProcessedFile] = useState<File | null>(null);
  const [processedPreview, setProcessedPreview] = useState<string | null>(null);
  const [processingHistory, setProcessingHistory] = useState<File[]>([]);
  const [redoHistory, setRedoHistory] = useState<File[]>([]);
  const [cropRect, setCropRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [strokes, setStrokes] = useState<ImageStroke[]>([]);
  const [drawingStrokePreview, setDrawingStrokePreview] = useState<ImageStroke | null>(null);
  const [brushColor, setBrushColor] = useState("#f02ea8");
  const [brushSize, setBrushSize] = useState(8);
  const [brushMode, setBrushMode] = useState<"pen" | "eraser">("pen");
  const [blurBrushMode, setBlurBrushMode] = useState<"blur" | "blur_eraser">("blur");
  const [previewDimensions, setPreviewDimensions] = useState<{ width: number; height: number } | null>(null);
  const [textOverlay, setTextOverlay] = useState<ImageTextOverlay>({
    text: "",
    color: "#ffffff",
    size: 36,
    x: 0.5,
    y: 0.5,
  });
  const [emojiOverlay, setEmojiOverlay] = useState<ImageEmojiOverlay>({
    emoji: "",
    size: 64,
    x: 0.5,
    y: 0.5,
  });
  const [operation, setOperation] = useState<ImageOperation>("original");
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(1);
  const [saturation, setSaturation] = useState(1);
  const [processing, setProcessing] = useState(false);
  const [sending, setSending] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [giphyOpen, setGiphyOpen] = useState(false);
  const [giphyInitialKind, setGiphyInitialKind] = useState<"gifs" | "emojis">("gifs");
  const imageInputRef = useRef<HTMLInputElement>(null);
  const drawingMaskId = `drawing-mask-${useId().replace(/:/g, "")}`;
  const previewImageRef = useRef<HTMLImageElement>(null);
  const cropStartRef = useRef<{ x: number; y: number } | null>(null);
  const drawingStrokeRef = useRef<ImageStroke | null>(null);
  const overlayDraggingRef = useRef(false);

  useEffect(() => {
    if (!imagePreview) return;
    return () => URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  useEffect(() => {
    if (!processedPreview) return;
    return () => URL.revokeObjectURL(processedPreview);
  }, [processedPreview]);

  if (!user) return null;

  const clearProcessedImage = () => {
    setProcessedFile(null);
    setProcessedPreview(null);
    setProcessingHistory([]);
    setRedoHistory([]);
  };

  const clearImage = () => {
    setImageFile(null);
    setImageExpirySeconds(null);
    setImagePreview(null);
    clearProcessedImage();
    setCropRect(null);
    cropStartRef.current = null;
    setStrokes([]);
    setDrawingStrokePreview(null);
    drawingStrokeRef.current = null;
    overlayDraggingRef.current = false;
    setTextOverlay({ text: "", color: "#ffffff", size: 36, x: 0.5, y: 0.5 });
    setEmojiOverlay({ emoji: "", size: 64, x: 0.5, y: 0.5 });
    setOperation("original");
    setBrightness(0);
    setContrast(1);
    setSaturation(1);
  };

  const acceptImageFile = (file: File) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Chỉ hỗ trợ ảnh JPEG, PNG, WebP hoặc GIF.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh tối đa 5 MB.");
      return;
    }

    clearImage();
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handlePickImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    acceptImageFile(file);
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (sending || processing) return;
    const item = Array.from(event.clipboardData?.items ?? []).find((entry) => entry.type.startsWith("image/"));
    const file = item?.getAsFile();
    if (!file) return;
    event.preventDefault();
    acceptImageFile(file);
    toast.success("Đã dán ảnh từ clipboard.");
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingFile(false);
    if (sending || processing) return;
    const file = event.dataTransfer?.files?.[0];
    if (file) acceptImageFile(file);
  };

  const applyImageOperation = async () => {
    const sourceFile = processedFile ?? imageFile;
    if (!sourceFile || operation === "original" || processing) return;
    if (operation === "crop" && !cropRect) {
      toast.error("Kéo trên ảnh để chọn vùng cần cắt trước.");
      return;
    }
    if (operation === "draw" && !strokes.length) {
      toast.error("Vẽ ít nhất một nét lên ảnh trước khi áp dụng.");
      return;
    }
    if (operation === "blur_brush" && !strokes.some((stroke) => stroke.mode === "blur")) {
      toast.error("Tô ít nhất một vùng cần làm mờ trước khi áp dụng.");
      return;
    }
    if (operation === "text" && !textOverlay.text.trim()) {
      toast.error("Nhập chữ muốn thêm lên ảnh trước.");
      return;
    }
    if (operation === "emoji" && !emojiOverlay.emoji) {
      toast.error("Chọn emoji muốn thêm lên ảnh trước.");
      return;
    }
    if (sourceFile.type === "image/gif") {
      toast.error("Xử lý OpenCV hiện hỗ trợ JPEG, PNG và WebP. Ảnh GIF vẫn gửi được ở dạng gốc.");
      return;
    }

    setProcessing(true);
    try {
      const displayWidth = previewImageRef.current?.getBoundingClientRect().width ?? 0;
      if ((operation === "text" || operation === "emoji") && displayWidth === 0) {
        toast.error("Ảnh xem trước chưa sẵn sàng. Hãy thử lại.");
        return;
      }
      const textRequest = operation === "text" && displayWidth > 0
        ? {
            text: textOverlay.text,
            color: textOverlay.color,
            x: textOverlay.x,
            y: textOverlay.y,
            sizeRatio: Math.min(0.5, textOverlay.size / displayWidth),
          }
        : undefined;
      const emojiRequest = operation === "emoji" && displayWidth > 0
        ? {
            emoji: emojiOverlay.emoji,
            x: emojiOverlay.x,
            y: emojiOverlay.y,
            sizeRatio: Math.min(0.5, emojiOverlay.size / displayWidth),
          }
        : undefined;
      const result = await chatService.processMessageImage(
        sourceFile,
        operation,
        brightness,
        contrast,
        cropRect ?? undefined,
        operation === "draw" || operation === "blur_brush" ? strokes : undefined,
        textRequest,
        emojiRequest,
        saturation,
      );
      const sourceName = imageFile?.name ?? sourceFile.name;
      const processed = new File(
        [result],
        sourceName.replace(/\.[^.]+$/, "") + "_fabae.jpg",
        { type: "image/jpeg" },
      );
      if (processedFile) {
        setProcessingHistory((history) => [...history, processedFile].slice(-10));
      }
      setRedoHistory([]);
      setProcessedFile(processed);
      setProcessedPreview(URL.createObjectURL(result));
      if (operation === "draw" || operation === "blur_brush") setStrokes([]);
      if (operation === "crop") setCropRect(null);
      if (operation === "text") setTextOverlay((current) => ({ ...current, text: "" }));
      if (operation === "emoji") setEmojiOverlay((current) => ({ ...current, emoji: "" }));
    } catch (error) {
      console.error(error);
      let message = "Không xử lý được ảnh.";
      if (axios.isAxiosError(error)) {
        const responseData = error.response?.data;
        if (responseData instanceof Blob) {
          try {
            const details = JSON.parse(await responseData.text()) as { message?: string };
            message = details.message || message;
          } catch {
            // Keep the generic message when the server did not return JSON.
          }
        } else if (typeof responseData?.message === "string") {
          message = responseData.message;
        } else if (!error.response) {
          message = "Không kết nối được dịch vụ Python/OpenCV. Hãy kiểm tra cửa sổ dịch vụ.";
        }
      }
      if (message.includes("không được hỗ trợ")) {
        message = "Dịch vụ OpenCV đang chạy mã cũ. Nhấn Ctrl+C ở cửa sổ Python rồi chạy lại python image_service/app.py.";
      }
      toast.error(message);
    } finally {
      setProcessing(false);
    }
  };

  const sendMessage = async () => {
    const content = value.trim();
    const fileToSend = processedFile ?? imageFile;
    if ((!content && !fileToSend) || sending || processing) return;
    setSending(true);

    const aiCommand = content.match(/^@ai\b\s*([\s\S]*)$/i);
    if (aiCommand) {
      if (fileToSend) {
        toast.error("Lệnh @ai hiện chỉ hỗ trợ câu hỏi dạng văn bản.");
        setSending(false);
        return;
      }
      if (selectedConvo.type !== "group") {
        toast.error("Lệnh @ai chỉ dùng được trong nhóm chat.");
        setSending(false);
        return;
      }
      const prompt = aiCommand[1].trim();
      if (!prompt) {
        toast.error("Hãy nhập câu hỏi sau @ai.");
        setSending(false);
        return;
      }
      try {
        await chatService.askAIInGroup(selectedConvo._id, prompt);
        setValue("");
      } catch (error) {
        const data = axios.isAxiosError(error) ? error.response?.data : null;
        if (data?.code === "AI_REPLY_FAILED") setValue("");
        toast.error(typeof data?.message === "string" ? data.message : "Không gửi được câu hỏi cho Fabae AI.");
      } finally {
        setSending(false);
      }
      return;
    }

    try {
      const imgUrl = fileToSend ? await chatService.uploadMessageImage(fileToSend, selectedConvo._id) : undefined;
      if (selectedConvo.type === "direct") {
        const participants = selectedConvo.participants;
        const otherUser = participants.find((participant) => participant._id !== user._id);
        if (!otherUser) throw new Error("Không tìm thấy người nhận tin nhắn");
        await sendDirectMessage(otherUser._id, content, imgUrl, imageExpirySeconds ?? undefined, activeReply?._id);
      } else {
        await sendGroupMessage(selectedConvo._id, content, imgUrl, imageExpirySeconds ?? undefined, activeReply?._id);
      }
      setValue("");
      if (activeReply) setReply(null);
      clearImage();
    } catch (error) {
      console.error(error);
      const message = axios.isAxiosError(error) && typeof error.response?.data?.message === "string"
        ? error.response.data.message
        : "Lỗi xảy ra khi gửi tin nhắn. Bạn hãy thử lại!";
      toast.error(message);
    } finally {
      setSending(false);
    }
  };

  const sendQuickReaction = async () => {
    if (sending || processing) return;
    setSending(true);
    try {
      if (selectedConvo.type === "direct") {
        const otherUser = selectedConvo.participants.find((participant) => participant._id !== user._id);
        if (!otherUser) throw new Error("Không tìm thấy người nhận tin nhắn");
        await sendDirectMessage(otherUser._id, "👍");
      } else {
        await sendGroupMessage(selectedConvo._id, "👍");
      }
    } catch {
      toast.error("Không gửi được phản hồi nhanh.");
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      sendMessage();
    }
  };

  const clearProcessing = () => {
    setOperation("original");
    setBrightness(0);
    setContrast(1);
    setSaturation(1);
    setCropRect(null);
    setStrokes([]);
    setDrawingStrokePreview(null);
    drawingStrokeRef.current = null;
    overlayDraggingRef.current = false;
    setTextOverlay({ text: "", color: "#ffffff", size: 36, x: 0.5, y: 0.5 });
    setEmojiOverlay({ emoji: "", size: 64, x: 0.5, y: 0.5 });
    clearProcessedImage();
  };

  const undoProcessing = () => {
    if (!processedFile) return;
    const previous = processingHistory[processingHistory.length - 1];
    setRedoHistory((history) => [processedFile, ...history].slice(0, 10));
    setProcessingHistory((history) => history.slice(0, -1));
    setProcessedFile(previous ?? null);
    setProcessedPreview(previous ? URL.createObjectURL(previous) : null);
  };

  const redoProcessing = () => {
    const next = redoHistory[0];
    if (!next) return;
    if (processedFile) {
      setProcessingHistory((history) => [...history, processedFile].slice(-10));
    }
    setRedoHistory((history) => history.slice(1));
    setProcessedFile(next);
    setProcessedPreview(URL.createObjectURL(next));
  };

  const getImagePoint = (event: React.PointerEvent<HTMLDivElement>) => {
    const bounds = previewImageRef.current?.getBoundingClientRect();
    if (!bounds || bounds.width === 0 || bounds.height === 0) return null;
    return {
      x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)),
    };
  };

  const updateCropRect = (start: { x: number; y: number }, end: { x: number; y: number }) => ({
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  });

  const handlePreviewPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (processing || sending) return;
    const point = getImagePoint(event);
    if (!point) return;
    if (operation === "draw" || operation === "blur_brush") {
      if (strokes.length >= 8) {
        toast.error("Có thể thêm tối đa 8 nét/vùng trong một lượt.");
        return;
      }
      const bounds = previewImageRef.current?.getBoundingClientRect();
      if (!bounds || bounds.width === 0) return;
      event.preventDefault();
      const newStroke: ImageStroke = {
        points: [point],
        color: brushColor,
        widthRatio: Math.min(0.1, brushSize / bounds.width),
        mode: operation === "draw" ? brushMode : blurBrushMode,
      };
      drawingStrokeRef.current = newStroke;
      setDrawingStrokePreview(newStroke);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (operation === "text" || operation === "emoji") {
      if (operation === "text" && !textOverlay.text.trim()) return;
      if (operation === "emoji" && !emojiOverlay.emoji) return;
      event.preventDefault();
      overlayDraggingRef.current = true;
      if (operation === "text") {
        setTextOverlay((current) => ({ ...current, x: point.x, y: point.y }));
      } else {
        setEmojiOverlay((current) => ({ ...current, x: point.x, y: point.y }));
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (operation !== "crop") return;
    event.preventDefault();
    cropStartRef.current = point;
    setCropRect({ ...point, width: 0, height: 0 });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePreviewPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const point = getImagePoint(event);
    if (!point) return;
    if (overlayDraggingRef.current && operation === "text") {
      setTextOverlay((current) => ({ ...current, x: point.x, y: point.y }));
      return;
    }
    if (overlayDraggingRef.current && operation === "emoji") {
      setEmojiOverlay((current) => ({ ...current, x: point.x, y: point.y }));
      return;
    }
    if ((operation === "draw" || operation === "blur_brush") && drawingStrokeRef.current) {
      const stroke = drawingStrokeRef.current;
      const previous = stroke.points[stroke.points.length - 1];
      if (Math.hypot(point.x - previous.x, point.y - previous.y) < 0.002 || stroke.points.length >= 120) return;
      const nextStroke = { ...stroke, points: [...stroke.points, point] };
      drawingStrokeRef.current = nextStroke;
      setDrawingStrokePreview(nextStroke);
      return;
    }
    if (operation === "crop" && cropStartRef.current) {
      setCropRect(updateCropRect(cropStartRef.current, point));
    }
  };

  const handlePreviewPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (overlayDraggingRef.current) {
      overlayDraggingRef.current = false;
      return;
    }
    if (drawingStrokeRef.current) {
      const point = getImagePoint(event);
      let finalStroke = drawingStrokeRef.current;
      const previous = finalStroke.points[finalStroke.points.length - 1];
      if (point && Math.hypot(point.x - previous.x, point.y - previous.y) >= 0.002 && finalStroke.points.length < 120) {
        finalStroke = { ...finalStroke, points: [...finalStroke.points, point] };
      }
      setStrokes((current) => [...current, finalStroke]);
      drawingStrokeRef.current = null;
      setDrawingStrokePreview(null);
      return;
    }
    if (!cropStartRef.current) return;
    const point = getImagePoint(event);
    if (point) {
      const nextCrop = updateCropRect(cropStartRef.current, point);
      if (nextCrop.width < 0.02 || nextCrop.height < 0.02) {
        setCropRect(null);
        toast.error("Vùng cắt hơi nhỏ. Hãy kéo chọn vùng lớn hơn.");
      } else {
        setCropRect(nextCrop);
      }
    }
    cropStartRef.current = null;
  };

  return (
    <div
      onPaste={handlePaste}
      onDragOver={(event) => {
        if (event.dataTransfer?.types.includes("Files")) {
          event.preventDefault();
          setIsDraggingFile(true);
        }
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setIsDraggingFile(false);
      }}
      onDrop={handleDrop}
      className={`min-h-[56px] space-y-3 border-t border-border bg-card p-3 transition-colors sm:p-4 ${isDraggingFile ? "bg-accent/70 ring-2 ring-inset ring-primary/60" : ""}`}
    >
      {imageFile && imagePreview && (
        <div className="space-y-3 rounded-2xl border border-primary/25 bg-background/90 p-3 shadow-xs sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-primary px-2.5 py-0.5 text-[11px] font-semibold text-white">
              <WandSparkles className="size-3" /> Studio ảnh OpenCV
            </span>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Chọn hiệu ứng, bấm <strong>Áp dụng</strong> để xem trước, rồi gửi ảnh.
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-3 sm:gap-4">
            <div
              className={`relative inline-block max-w-full ${operation === "crop" || operation === "draw" || operation === "blur_brush" || operation === "text" || operation === "emoji" ? "touch-none cursor-crosshair" : ""}`}
              onPointerDown={handlePreviewPointerDown}
              onPointerMove={handlePreviewPointerMove}
              onPointerUp={handlePreviewPointerUp}
              onPointerCancel={() => {
                cropStartRef.current = null;
                drawingStrokeRef.current = null;
                setDrawingStrokePreview(null);
                overlayDraggingRef.current = false;
              }}
            >
              <img
                ref={previewImageRef}
                src={processedPreview ?? imagePreview}
                alt={processedPreview ? "Ảnh sau xử lý" : "Ảnh sẽ gửi"}
                className="block max-h-64 max-w-full select-none rounded-lg object-contain sm:max-w-80"
                draggable={false}
                onLoad={(event) => setPreviewDimensions({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                })}
              />
              {operation === "crop" && cropRect && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute border-2 border-white bg-primary/20 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
                  style={{
                    left: `${cropRect.x * 100}%`,
                    top: `${cropRect.y * 100}%`,
                    width: `${cropRect.width * 100}%`,
                    height: `${cropRect.height * 100}%`,
                  }}
                />
              )}
              {operation === "draw" && previewDimensions && (
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 size-full"
                  viewBox={`0 0 ${previewDimensions.width} ${previewDimensions.height}`}
                >
                  {(() => {
                    const currentStrokes = [...strokes, ...(drawingStrokePreview ? [drawingStrokePreview] : [])];
                    const runs: Array<{ pens: ImageStroke[]; erasers: ImageStroke[] }> = [];
                    let currentPens: ImageStroke[] = [];
                    for (const stroke of currentStrokes) {
                      if (stroke.mode === "pen") {
                        currentPens.push(stroke);
                      } else {
                        if (currentPens.length) {
                          runs.push({ pens: currentPens, erasers: [] });
                          currentPens = [];
                        }
                        runs.forEach((run) => run.erasers.push(stroke));
                      }
                    }
                    if (currentPens.length) runs.push({ pens: currentPens, erasers: [] });

                    return runs.map((run, runIndex) => {
                      const maskId = `${drawingMaskId}-${runIndex}`;
                      return (
                        <g key={`run-${runIndex}`}>
                          {run.erasers.length > 0 && (
                            <defs>
                              <mask id={maskId} x="0" y="0" width={previewDimensions.width} height={previewDimensions.height} maskUnits="userSpaceOnUse">
                                <rect width={previewDimensions.width} height={previewDimensions.height} fill="white" />
                                {run.erasers.map((stroke, index) => {
                                  const points = stroke.points
                                    .map((point) => `${point.x * previewDimensions.width},${point.y * previewDimensions.height}`)
                                    .join(" ");
                                  const width = Math.max(1, stroke.widthRatio * previewDimensions.width);
                                  const firstPoint = stroke.points[0];
                                  return (
                                    <g key={`erase-${index}`}>
                                      <polyline points={points} fill="none" stroke="black" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
                                      {stroke.points.length === 1 && (
                                        <circle cx={firstPoint.x * previewDimensions.width} cy={firstPoint.y * previewDimensions.height} r={width / 2} fill="black" />
                                      )}
                                    </g>
                                  );
                                })}
                              </mask>
                            </defs>
                          )}
                          <g mask={run.erasers.length ? `url(#${maskId})` : undefined}>
                            {run.pens.map((stroke, index) => {
                              const points = stroke.points
                                .map((point) => `${point.x * previewDimensions.width},${point.y * previewDimensions.height}`)
                                .join(" ");
                              const width = Math.max(1, stroke.widthRatio * previewDimensions.width);
                              const firstPoint = stroke.points[0];
                              return (
                                <g key={`pen-${index}`}>
                                  <polyline points={points} fill="none" stroke={stroke.color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
                                  {stroke.points.length === 1 && (
                                    <circle cx={firstPoint.x * previewDimensions.width} cy={firstPoint.y * previewDimensions.height} r={width / 2} fill={stroke.color} />
                                  )}
                                </g>
                              );
                            })}
                          </g>
                        </g>
                      );
                    });
                  })()}
                </svg>
              )}
              {operation === "blur_brush" && previewDimensions && (
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 size-full"
                  viewBox={`0 0 ${previewDimensions.width} ${previewDimensions.height}`}
                >
                  {(() => {
                    const currentStrokes = [...strokes, ...(drawingStrokePreview ? [drawingStrokePreview] : [])];
                    const runs: Array<{ blurs: ImageStroke[]; erasers: ImageStroke[] }> = [];
                    let currentBlurs: ImageStroke[] = [];
                    for (const stroke of currentStrokes) {
                      if (stroke.mode === "blur") {
                        currentBlurs.push(stroke);
                      } else {
                        if (currentBlurs.length) {
                          runs.push({ blurs: currentBlurs, erasers: [] });
                          currentBlurs = [];
                        }
                        runs.forEach((run) => run.erasers.push(stroke));
                      }
                    }
                    if (currentBlurs.length) runs.push({ blurs: currentBlurs, erasers: [] });

                    return runs.map((run, runIndex) => {
                      const maskId = `${drawingMaskId}-blur-${runIndex}`;
                      return (
                        <g key={`blur-run-${runIndex}`}>
                          {run.erasers.length > 0 && (
                            <defs>
                              <mask id={maskId} x="0" y="0" width={previewDimensions.width} height={previewDimensions.height} maskUnits="userSpaceOnUse">
                                <rect width={previewDimensions.width} height={previewDimensions.height} fill="white" />
                                {run.erasers.map((stroke, index) => {
                                  const points = stroke.points
                                    .map((point) => `${point.x * previewDimensions.width},${point.y * previewDimensions.height}`)
                                    .join(" ");
                                  const width = Math.max(1, stroke.widthRatio * previewDimensions.width);
                                  const firstPoint = stroke.points[0];
                                  return (
                                    <g key={`blur-erase-${index}`}>
                                      <polyline points={points} fill="none" stroke="black" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
                                      {stroke.points.length === 1 && (
                                        <circle cx={firstPoint.x * previewDimensions.width} cy={firstPoint.y * previewDimensions.height} r={width / 2} fill="black" />
                                      )}
                                    </g>
                                  );
                                })}
                              </mask>
                            </defs>
                          )}
                          <g mask={run.erasers.length ? `url(#${maskId})` : undefined}>
                            {run.blurs.map((stroke, index) => {
                              const points = stroke.points
                                .map((point) => `${point.x * previewDimensions.width},${point.y * previewDimensions.height}`)
                                .join(" ");
                              const width = Math.max(1, stroke.widthRatio * previewDimensions.width);
                              const firstPoint = stroke.points[0];
                              return (
                                <g key={`blur-${index}`}>
                                  <polyline points={points} fill="none" stroke="#27c8dc" strokeOpacity="0.55" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
                                  {stroke.points.length === 1 && (
                                    <circle cx={firstPoint.x * previewDimensions.width} cy={firstPoint.y * previewDimensions.height} r={width / 2} fill="#27c8dc" fillOpacity="0.55" />
                                  )}
                                </g>
                              );
                            })}
                          </g>
                        </g>
                      );
                    });
                  })()}
                </svg>
              )}
              {operation === "text" && textOverlay.text.trim() && previewDimensions && (
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 size-full"
                  viewBox={`0 0 ${previewDimensions.width} ${previewDimensions.height}`}
                >
                  <text
                    x={textOverlay.x * previewDimensions.width}
                    y={textOverlay.y * previewDimensions.height}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontFamily="Arial, sans-serif"
                    fontSize={textOverlay.size * previewDimensions.width / (previewImageRef.current?.clientWidth || 1)}
                    fill={textOverlay.color}
                    stroke="#111111"
                    strokeWidth={Math.max(1, textOverlay.size / 18)}
                    paintOrder="stroke"
                  >
                    {textOverlay.text}
                  </text>
                </svg>
              )}
              {operation === "emoji" && emojiOverlay.emoji && previewDimensions && (
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 size-full"
                  viewBox={`0 0 ${previewDimensions.width} ${previewDimensions.height}`}
                >
                  <text
                    x={emojiOverlay.x * previewDimensions.width}
                    y={emojiOverlay.y * previewDimensions.height}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontFamily="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif"
                    fontSize={emojiOverlay.size * previewDimensions.width / (previewImageRef.current?.clientWidth || 1)}
                  >
                    {emojiOverlay.emoji}
                  </text>
                </svg>
              )}
            </div>
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
              {processedFile?.name ?? imageFile.name}
            </span>
            <Button type="button" variant="ghost" size="icon-sm" onClick={clearImage} disabled={processing || sending} aria-label="Bỏ ảnh">
              <X className="size-4" />
            </Button>
          </div>

          <label className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            Ảnh hết hạn sau
            <select
              aria-label="Thời hạn xem ảnh trong tin nhắn"
              value={imageExpirySeconds ?? "never"}
              disabled={processing || sending}
              onChange={(event) => setImageExpirySeconds(event.target.value === "never" ? null : Number(event.target.value))}
              className="h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="never">Không hết hạn</option>
              <option value={3600}>1 giờ</option>
              <option value={86400}>24 giờ</option>
              <option value={604800}>7 ngày</option>
            </select>
            <span>Tin nhắn chữ đi kèm vẫn còn sau khi ảnh hết hạn.</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {(processedFile ?? imageFile) && <CreatorApplyDialog file={(processedFile ?? imageFile)!} onApply={(file) => {
              if (processedFile) setProcessingHistory((history) => [...history, processedFile].slice(-10));
              setRedoHistory([]); setProcessedFile(file); setProcessedPreview(URL.createObjectURL(file)); setOperation("original");
            }} />}
            <label htmlFor="image-operation" className="text-sm text-muted-foreground">
              <SlidersHorizontal className="mr-1 inline size-4" />
              OpenCV
            </label>
            <select
              id="image-operation"
              value={operation}
              disabled={processing || sending}
              onChange={(event) => {
                const nextOperation = event.target.value as ImageOperation;
                if (nextOperation === "original") {
                  clearProcessing();
                  return;
                }
                setOperation(nextOperation);
                setCropRect(null);
                cropStartRef.current = null;
                if (nextOperation !== "draw" && nextOperation !== "blur_brush") {
                  setStrokes([]);
                  setDrawingStrokePreview(null);
                  drawingStrokeRef.current = null;
                }
              }}
              className="h-10 min-w-40 rounded-lg border border-input bg-card px-3 text-sm"
            >
              <option value="original">Ảnh gốc</option>
              <optgroup label="Bộ lọc ảnh">
                {imageFilterOperations.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Thuật toán trong môn học">
                {imageAnalysisOperations.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Biến đổi hình học">
                {imageTransformOperations.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
            </select>

            {operationDescriptions[operation] && (
              <span className="basis-full text-xs text-muted-foreground">
                {operationDescriptions[operation]}
              </span>
            )}
            {operation === "crop" && (
              <span className="basis-full text-xs text-muted-foreground">
                Kéo chuột hoặc ngón tay trên ảnh để chọn vùng cần giữ lại.
              </span>
            )}
            {operation === "draw" && (
              <div className="basis-full flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>Kéo trên ảnh để vẽ hoặc tẩy nét.</span>
                <Button
                  type="button"
                  variant={brushMode === "pen" ? "default" : "outline"}
                  size="sm"
                  disabled={processing || sending}
                  onClick={() => setBrushMode("pen")}
                >
                  <Pencil className="mr-1 size-4" /> Bút
                </Button>
                <Button
                  type="button"
                  variant={brushMode === "eraser" ? "default" : "outline"}
                  size="sm"
                  disabled={processing || sending}
                  onClick={() => setBrushMode("eraser")}
                >
                  <Eraser className="mr-1 size-4" /> Tẩy
                </Button>
                <label className="flex items-center gap-2">
                  Màu
                  <input
                    aria-label="Màu bút vẽ"
                    type="color"
                    value={brushColor}
                    disabled={processing || sending || brushMode === "eraser"}
                    onChange={(event) => setBrushColor(event.target.value)}
                    className="size-8 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
                <label className="flex items-center gap-2">
                  Độ dày {brushSize}
                  <input
                    aria-label="Độ dày nét vẽ"
                    type="range"
                    min="2"
                    max="30"
                    step="1"
                    value={brushSize}
                    disabled={processing || sending}
                    onChange={(event) => setBrushSize(Number(event.target.value))}
                  />
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!strokes.length || processing || sending}
                  onClick={() => setStrokes((current) => current.slice(0, -1))}
                >
                  Bỏ nét cuối ({strokes.length})
                </Button>
              </div>
            )}
            {operation === "blur_brush" && (
              <div className="basis-full flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>Tô vùng cần làm mờ; tẩy để bỏ vùng đã chọn.</span>
                <Button
                  type="button"
                  variant={blurBrushMode === "blur" ? "default" : "outline"}
                  size="sm"
                  disabled={processing || sending}
                  onClick={() => setBlurBrushMode("blur")}
                >
                  Cọ mờ
                </Button>
                <Button
                  type="button"
                  variant={blurBrushMode === "blur_eraser" ? "default" : "outline"}
                  size="sm"
                  disabled={processing || sending}
                  onClick={() => setBlurBrushMode("blur_eraser")}
                >
                  <Eraser className="mr-1 size-4" /> Tẩy vùng
                </Button>
                <label className="flex items-center gap-2">
                  Cỡ cọ {brushSize}
                  <input
                    aria-label="Kích thước cọ làm mờ"
                    type="range"
                    min="8"
                    max="80"
                    step="2"
                    value={brushSize}
                    disabled={processing || sending}
                    onChange={(event) => setBrushSize(Number(event.target.value))}
                  />
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!strokes.length || processing || sending}
                  onClick={() => setStrokes((current) => current.slice(0, -1))}
                >
                  Bỏ nét cuối ({strokes.length})
                </Button>
              </div>
            )}
            {operation === "text" && (
              <div className="basis-full flex flex-wrap items-center gap-3">
                <Input
                  value={textOverlay.text}
                  maxLength={200}
                  disabled={processing || sending}
                  onChange={(event) => setTextOverlay((current) => ({ ...current, text: event.target.value }))}
                  placeholder="Nhập chữ tiếng Việt..."
                  aria-label="Chữ chèn lên ảnh"
                  className="h-9 min-w-40 flex-1"
                />
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  Màu chữ
                  <input
                    aria-label="Màu chữ"
                    type="color"
                    value={textOverlay.color}
                    disabled={processing || sending}
                    onChange={(event) => setTextOverlay((current) => ({ ...current, color: event.target.value }))}
                    className="size-8 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  Cỡ {textOverlay.size}
                  <input
                    aria-label="Cỡ chữ trên ảnh"
                    type="range"
                    min="16"
                    max="64"
                    step="2"
                    value={textOverlay.size}
                    disabled={processing || sending}
                    onChange={(event) => setTextOverlay((current) => ({ ...current, size: Number(event.target.value) }))}
                  />
                </label>
              </div>
            )}
            {operation === "emoji" && (
              <div className="basis-full flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span>Chọn emoji</span>
                <EmojiPicker onChange={(emoji) => setEmojiOverlay((current) => ({ ...current, emoji }))} />
                {emojiOverlay.emoji && <span className="text-3xl">{emojiOverlay.emoji}</span>}
                <label className="flex items-center gap-2 text-xs">
                  Cỡ {emojiOverlay.size}
                  <input
                    aria-label="Kích thước emoji"
                    type="range"
                    min="24"
                    max="120"
                    step="4"
                    value={emojiOverlay.size}
                    disabled={processing || sending}
                    onChange={(event) => setEmojiOverlay((current) => ({ ...current, size: Number(event.target.value) }))}
                  />
                </label>
              </div>
            )}

            {operation === "brightness_contrast" && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <label className="flex items-center gap-1">
                  Sáng {brightness}
                  <input
                    aria-label="Độ sáng"
                    type="range"
                    min="-100"
                    max="100"
                    step="5"
                    value={brightness}
                    disabled={processing || sending}
                    onChange={(event) => {
                      setBrightness(Number(event.target.value));
                    }}
                  />
                </label>
                <label className="flex items-center gap-1">
                  Tương phản {contrast.toFixed(1)}
                  <input
                    aria-label="Độ tương phản"
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.1"
                    value={contrast}
                    disabled={processing || sending}
                    onChange={(event) => {
                      setContrast(Number(event.target.value));
                    }}
                  />
                </label>
                <label className="flex items-center gap-1">
                  Bão hòa {saturation.toFixed(1)}
                  <input
                    aria-label="Độ bão hòa màu"
                    type="range"
                    min="0"
                    max="2"
                    step="0.1"
                    value={saturation}
                    disabled={processing || sending}
                    onChange={(event) => setSaturation(Number(event.target.value))}
                  />
                </label>
              </div>
            )}

            {operation !== "original" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={processing || sending || (operation === "crop" && !cropRect) || (operation === "draw" && !strokes.length) || (operation === "blur_brush" && !strokes.some((stroke) => stroke.mode === "blur")) || (operation === "text" && !textOverlay.text.trim()) || (operation === "emoji" && !emojiOverlay.emoji)}
                onClick={applyImageOperation}
              >
                {processing ? (
                  <LoaderCircle className="mr-1 size-4 animate-spin" />
                ) : (
                  <WandSparkles className="mr-1 size-4" />
                )}
                Áp dụng
              </Button>
            )}
            {(processedFile || processingHistory.length > 0) && (
              <Button type="button" variant="ghost" size="sm" disabled={!processedFile || processing || sending} onClick={undoProcessing}>
                Hoàn tác
              </Button>
            )}
            {redoHistory.length > 0 && (
              <Button type="button" variant="ghost" size="sm" disabled={processing || sending} onClick={redoProcessing}>
                Làm lại
              </Button>
            )}
            {processedFile && (
              <Button type="button" variant="ghost" size="sm" disabled={processing || sending} onClick={clearProcessing}>
                Về ảnh gốc
              </Button>
            )}
          </div>
        </div>
      )}

      {activeReply && <div className="flex items-center gap-3 rounded-xl border-l-2 border-primary bg-muted/60 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-primary">Đang trả lời {activeReply.isOwn ? "chính mình" : selectedConvo.participants.find((p) => p._id === activeReply.senderId)?.displayName ?? "tin nhắn"}</p>
          <p className="truncate text-xs text-muted-foreground">{activeReply.content || (activeReply.imgUrl ? "📷 Hình ảnh" : "Tin nhắn")}</p>
        </div>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Hủy trả lời" onClick={() => setReply(null)}><X className="size-4" /></Button>
      </div>}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <input
          ref={imageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={handlePickImage}
          aria-label="Chọn ảnh gửi trong tin nhắn"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 rounded-xl text-muted-foreground hover:bg-accent hover:text-primary"
          disabled={sending || processing}
          onClick={() => imageInputRef.current?.click()}
          aria-label="Đính kèm ảnh"
          title="Đính kèm ảnh"
        >
          <ImagePlus className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 rounded-xl text-muted-foreground hover:bg-accent hover:text-primary"
          disabled={sending || processing}
          onClick={() => { setGiphyInitialKind("gifs"); setGiphyOpen(true); }}
          aria-label="Chọn GIF, sticker hoặc emoji"
          title="GIF, sticker và emoji"
        >
          <Sticker className="size-4" />
        </Button>

        <div className="min-w-0 flex-1">
          <Input
            id="chat-message-input"
            onKeyPress={handleKeyPress}
            maxLength={10000}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={imageFile ? "Thêm lời nhắn cho ảnh..." : "Soạn tin nhắn hoặc Ctrl+V dán ảnh..."}
            className="h-10 min-w-0 resize-none rounded-xl border-border bg-background/90"
          />
        </div>
        <Button type="button" variant="outline" className="h-10 shrink-0 gap-1.5 px-2.5" disabled={sending || processing}
          onClick={() => { setGiphyInitialKind("emojis"); setGiphyOpen(true); }} aria-label="Mở emoji" title="Tìm emoji theo tên">
          <Smile className="size-4" /><span className="text-xs">Emoji</span>
        </Button>

        {!value.trim() && !imageFile ? (
          <Button
            type="button"
            onClick={() => void sendQuickReaction()}
            className="h-10 shrink-0 rounded-xl bg-accent px-3.5 text-primary shadow-xs hover:bg-primary hover:text-white"
            disabled={sending || processing}
            aria-label="Gửi nhanh biểu tượng thích"
            title="Gửi nhanh 👍"
          >
            {sending ? <LoaderCircle className="size-4 animate-spin" /> : <ThumbsUp className="size-4" />}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={sendMessage}
            className="h-10 shrink-0 rounded-xl bg-gradient-chat px-4 text-white shadow-bubble hover:opacity-95"
            disabled={(!value.trim() && !imageFile) || sending || processing}
            aria-label="Gửi tin nhắn"
          >
            {sending || processing ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
          </Button>
        )}
      </div>
      <GiphyPickerDialog open={giphyOpen} onOpenChange={setGiphyOpen} onSelect={acceptImageFile}
        onSelectEmoji={(emoji) => setValue((current) => `${current}${emoji}`)} initialKind={giphyInitialKind} />
    </div>
  );
};

export default MessageInput;
