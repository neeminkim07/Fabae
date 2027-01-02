import sharp from "sharp";
import {
  MAX_IMAGE_PIXELS,
  getMessageImageDimensions,
  getMessageImageExtension,
  hasAllowedMessageImageDimensions,
  hasValidImageSignature,
} from "../middlewares/messageImageUpload.js";

const MAX_GIF_FRAMES = 100;
const MAX_GIF_PIXELS = 50_000_000;

export class UploadedImageError extends Error {
  constructor(message, status = 400, options) {
    super(message, options);
    this.status = status;
  }
}

export async function validateUploadedImage(file) {
  const { buffer, mimetype } = file;
  const extension = getMessageImageExtension(mimetype);
  if (!extension || !hasValidImageSignature(mimetype, buffer)) {
    throw new UploadedImageError("Định dạng ảnh không được hỗ trợ");
  }
  const dimensions = getMessageImageDimensions(mimetype, buffer);
  if (!dimensions) throw new UploadedImageError("Không đọc được kích thước ảnh");
  if (!hasAllowedMessageImageDimensions(dimensions)) {
    throw new UploadedImageError("Ảnh vượt giới hạn 25 triệu điểm ảnh", 413);
  }

  try {
    const options = { failOn: "error", limitInputPixels: MAX_IMAGE_PIXELS };
    const image = sharp(buffer, options);
    const metadata = await image.metadata();
    const format = extension === ".jpg" ? "jpeg" : extension.slice(1);
    if (metadata.format !== format || metadata.width !== dimensions.width || metadata.height !== dimensions.height) {
      throw new UploadedImageError("Định dạng hoặc kích thước ảnh không khớp với tệp");
    }

    if (format === "gif") {
      const frames = metadata.pages ?? 1;
      if (frames > MAX_GIF_FRAMES) {
        throw new UploadedImageError(`Ảnh GIF vượt giới hạn ${MAX_GIF_FRAMES} khung hình`, 413);
      }
      // Bound the decoded animation, including frames beyond the first preview.
      if (dimensions.width * dimensions.height * frames > MAX_GIF_PIXELS) {
        throw new UploadedImageError("Ảnh GIF vượt giới hạn 50 triệu điểm ảnh tính trên tất cả khung hình", 413);
      }
      await sharp(buffer, { ...options, animated: true, limitInputPixels: MAX_GIF_PIXELS }).stats();
    } else {
      await image.stats();
    }
    return extension;
  } catch (error) {
    if (error instanceof UploadedImageError) throw error;
    throw new UploadedImageError("Không giải mã được ảnh. Hãy thử lưu lại ảnh hoặc chọn tệp khác.", 400, { cause: error });
  }
}
