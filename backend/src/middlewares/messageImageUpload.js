import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";

const imageExtensions = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
]);
export const MAX_IMAGE_PIXELS = 25_000_000;
const JPEG_START_OF_FRAME = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

export const uploadsDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../uploads",
);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    callback(null, imageExtensions.has(file.mimetype));
  },
});

export const parseMessageImage = (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (error) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return res.status(status).json({
        message: status === 413 ? "Ảnh tối đa 20 MB" : "Không thể tải ảnh lên",
      });
    }
    return next();
  });
};

export const getMessageImageExtension = (mimeType) => imageExtensions.get(mimeType);

export const hasValidImageSignature = (mimeType, buffer) => {
  if (!buffer) return false;
  if (mimeType === "image/jpeg") return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === "image/gif") return buffer.subarray(0, 6).toString("ascii").match(/^GIF8[79]a$/) !== null;
  if (mimeType === "image/webp") {
    return buffer.subarray(0, 4).toString("ascii") === "RIFF"
      && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return false;
};

export const getMessageImageDimensions = (mimeType, buffer) => {
  if (!buffer) return null;
  if (mimeType === "image/png" && buffer.length >= 33
    && buffer.subarray(12, 16).toString("ascii") === "IHDR"
    && buffer.readUInt32BE(8) === 13) {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  if (mimeType === "image/gif" && buffer.length >= 13) {
    return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
  }
  if (mimeType === "image/webp" && buffer.length >= 30
    && buffer.readUInt32LE(4) + 8 <= buffer.length
    && buffer.readUInt32LE(16) + 20 <= buffer.readUInt32LE(4) + 8) {
    const chunk = buffer.subarray(12, 16).toString("ascii");
    if (chunk === "VP8X" && buffer.readUInt32LE(16) >= 10) {
      return {
        width: 1 + buffer.readUIntLE(24, 3),
        height: 1 + buffer.readUIntLE(27, 3),
      };
    }
    if (chunk === "VP8L" && buffer[20] === 0x2f && buffer.readUInt32LE(16) >= 5) {
      const bits = buffer.subarray(21, 25);
      return {
        width: 1 + bits[0] + ((bits[1] & 0x3f) << 8),
        height: 1 + (bits[1] >> 6) + (bits[2] << 2) + ((bits[3] & 0x0f) << 10),
      };
    }
    if (chunk === "VP8 " && buffer.readUInt32LE(16) >= 10 && buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a) {
      return {
        width: buffer.readUInt16LE(26) & 0x3fff,
        height: buffer.readUInt16LE(28) & 0x3fff,
      };
    }
    return null;
  }
  if (mimeType !== "image/jpeg" || buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;

  let cursor = 2;
  while (cursor + 4 <= buffer.length) {
    if (buffer[cursor] !== 0xff) {
      cursor += 1;
      continue;
    }
    while (cursor < buffer.length && buffer[cursor] === 0xff) cursor += 1;
    if (cursor >= buffer.length) break;
    const marker = buffer[cursor++];
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (cursor + 2 > buffer.length) break;
    const segmentLength = buffer.readUInt16BE(cursor);
    if (segmentLength < 2 || cursor + segmentLength > buffer.length) break;
    if (JPEG_START_OF_FRAME.has(marker) && segmentLength >= 7) {
      return {
        height: buffer.readUInt16BE(cursor + 3),
        width: buffer.readUInt16BE(cursor + 5),
      };
    }
    cursor += segmentLength;
  }
  return null;
};

export const hasAllowedMessageImageDimensions = (dimensions) => Boolean(
  dimensions
  && Number.isInteger(dimensions.width) && dimensions.width > 0
  && Number.isInteger(dimensions.height) && dimensions.height > 0
  && dimensions.width * dimensions.height <= MAX_IMAGE_PIXELS,
);
