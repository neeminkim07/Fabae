export const processImage = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "Chọn ảnh JPEG, PNG, WebP hoặc GIF" });
  }

  const params = new URLSearchParams({
    operation: String(req.body.operation || ""),
    brightness: String(req.body.brightness ?? "0"),
    contrast: String(req.body.contrast ?? "1"),
    saturation: String(req.body.saturation ?? "1"),
    cropX: String(req.body.cropX ?? ""),
    cropY: String(req.body.cropY ?? ""),
    cropWidth: String(req.body.cropWidth ?? ""),
    cropHeight: String(req.body.cropHeight ?? ""),
  });
  let serializedStrokes = "";
  if (req.body.strokes) {
    try {
      const strokes = JSON.parse(req.body.strokes);
      const isValid = Array.isArray(strokes)
        && strokes.length > 0
        && strokes.length <= 8
        && strokes.every((stroke) =>
          /^#[\da-f]{6}$/i.test(stroke.color)
          && ["pen", "eraser", "blur", "blur_eraser"].includes(stroke.mode)
          && Number.isFinite(stroke.widthRatio)
          && stroke.widthRatio >= 0.001
          && stroke.widthRatio <= 0.1
          && Array.isArray(stroke.points)
          && stroke.points.length > 0
          && stroke.points.length <= 120
          && stroke.points.every((point) =>
            Number.isFinite(point.x) && point.x >= 0 && point.x <= 1
            && Number.isFinite(point.y) && point.y >= 0 && point.y <= 1
          )
        );
      if (!isValid) return res.status(400).json({ message: "Các nét vẽ không hợp lệ" });
      serializedStrokes = JSON.stringify(strokes);
      if (serializedStrokes.length > 50_000) {
        return res.status(400).json({ message: "Ảnh có quá nhiều nét vẽ" });
      }
    } catch {
      return res.status(400).json({ message: "Dữ liệu nét vẽ không hợp lệ" });
    }
  }
  if (req.body.operation === "draw" && !serializedStrokes) {
    return res.status(400).json({ message: "Hãy vẽ ít nhất một nét lên ảnh" });
  }
  if (req.body.operation === "blur_brush" && (!serializedStrokes || !JSON.parse(serializedStrokes).some((stroke) => stroke.mode === "blur"))) {
    return res.status(400).json({ message: "Hãy tô ít nhất một vùng cần làm mờ" });
  }
  let encodedTextOverlay = "";
  if (req.body.textOverlay) {
    try {
      const textOverlay = JSON.parse(req.body.textOverlay);
      const validTextOverlay = typeof textOverlay.text === "string"
        && textOverlay.text.trim().length > 0
        && textOverlay.text.length <= 200
        && /^#[\da-f]{6}$/i.test(textOverlay.color)
        && Number.isFinite(textOverlay.x) && textOverlay.x >= 0 && textOverlay.x <= 1
        && Number.isFinite(textOverlay.y) && textOverlay.y >= 0 && textOverlay.y <= 1
        && Number.isFinite(textOverlay.sizeRatio)
        && textOverlay.sizeRatio >= 0.02 && textOverlay.sizeRatio <= 0.5;
      if (!validTextOverlay) {
        return res.status(400).json({ message: "Nội dung hoặc vị trí chữ không hợp lệ" });
      }
      encodedTextOverlay = Buffer.from(JSON.stringify(textOverlay)).toString("base64url");
    } catch {
      return res.status(400).json({ message: "Dữ liệu chữ trên ảnh không hợp lệ" });
    }
  }
  if (req.body.operation === "text" && !encodedTextOverlay) {
    return res.status(400).json({ message: "Nhập chữ muốn thêm lên ảnh" });
  }
  let encodedEmojiOverlay = "";
  if (req.body.emojiOverlay) {
    try {
      const emojiOverlay = JSON.parse(req.body.emojiOverlay);
      const validEmojiOverlay = typeof emojiOverlay.emoji === "string"
        && emojiOverlay.emoji.trim().length > 0
        && emojiOverlay.emoji.length <= 16
        && !/\s/.test(emojiOverlay.emoji)
        && Number.isFinite(emojiOverlay.x) && emojiOverlay.x >= 0 && emojiOverlay.x <= 1
        && Number.isFinite(emojiOverlay.y) && emojiOverlay.y >= 0 && emojiOverlay.y <= 1
        && Number.isFinite(emojiOverlay.sizeRatio)
        && emojiOverlay.sizeRatio >= 0.02 && emojiOverlay.sizeRatio <= 0.5;
      if (!validEmojiOverlay) {
        return res.status(400).json({ message: "Emoji hoặc vị trí sticker không hợp lệ" });
      }
      encodedEmojiOverlay = Buffer.from(JSON.stringify(emojiOverlay)).toString("base64url");
    } catch {
      return res.status(400).json({ message: "Dữ liệu sticker không hợp lệ" });
    }
  }
  if (req.body.operation === "emoji" && !encodedEmojiOverlay) {
    return res.status(400).json({ message: "Chọn emoji muốn thêm lên ảnh" });
  }

  try {
    const imageProcessorUrl = process.env.IMAGE_PROCESSOR_URL || "http://127.0.0.1:8001/process";
    const processorResponse = await fetch(`${imageProcessorUrl}?${params}`, {
      method: "POST",
      headers: {
        "Content-Type": req.file.mimetype,
        ...(serializedStrokes ? { "X-Image-Strokes": serializedStrokes } : {}),
        ...(encodedTextOverlay ? { "X-Image-Text": encodedTextOverlay } : {}),
        ...(encodedEmojiOverlay ? { "X-Image-Emoji": encodedEmojiOverlay } : {}),
      },
      body: req.file.buffer,
      signal: AbortSignal.timeout(30_000),
    });

    if (!processorResponse.ok) {
      const error = await processorResponse.json().catch(() => ({}));
      const status = processorResponse.status === 400 || processorResponse.status === 422
        ? processorResponse.status
        : processorResponse.status === 413 ? 413 : 502;
      return res.status(status).json({ message: error.message || "Không thể xử lý ảnh" });
    }

    const output = Buffer.from(await processorResponse.arrayBuffer());
    if (output.length < 3 || output[0] !== 0xff || output[1] !== 0xd8 || output[2] !== 0xff) {
      return res.status(502).json({ message: "Dịch vụ xử lý trả về dữ liệu ảnh không hợp lệ" });
    }

    res.set({
      "Content-Type": "image/jpeg",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    return res.status(200).send(output);
  } catch (error) {
    const unavailable = error.cause?.code === "ECONNREFUSED" || error.code === "ECONNREFUSED";
    const timedOut = error.name === "TimeoutError" || error.name === "AbortError";
    console.error("Lỗi khi gọi dịch vụ OpenCV:", error.message);
    return res.status(unavailable ? 503 : 502).json({
      message: timedOut
        ? "Xử lý ảnh mất quá nhiều thời gian"
        : "Không kết nối được dịch vụ OpenCV. Hãy khởi động image_service trước.",
    });
  }
};
