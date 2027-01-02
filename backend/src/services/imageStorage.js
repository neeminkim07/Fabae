import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { uploadsDirectory } from "../middlewares/messageImageUpload.js";

const filenamePattern = /^[\da-f-]{36}\.(?:jpg|png|webp|gif)$/i;
const contentTypes = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
const privateImageLimit = 20 * 1024 * 1024;

export const hasCloudinaryConfig = () => Boolean(
  process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET,
);

export function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

export const isImageFilename = (filename) => typeof filename === "string" && filenamePattern.test(filename);

export function messageImageFilename(url) {
  if (typeof url !== "string") return null;
  const match = url.match(/^\/(?:api\/messages\/images|uploads)\/([^/]+)$/);
  return match && isImageFilename(match[1]) ? match[1] : null;
}

function imageKey(folder, filename) {
  if (!isImageFilename(filename)) throw new Error("Tên tệp ảnh không hợp lệ");
  const extension = path.extname(filename);
  return { publicId: `fabae/${folder}/${path.basename(filename, extension)}`, format: extension.slice(1).toLowerCase() };
}

function uploadCloudImage(folder, filename, bytes, type) {
  const { publicId } = imageKey(folder, filename);
  return new Promise((resolve, reject) => {
    const upload = cloudinary.uploader.upload_stream({
      public_id: publicId, type, resource_type: "image", overwrite: false, timeout: 20_000,
    }, (error, result) => {
      if (error) return reject(error);
      if (!result?.public_id) return reject(new Error("Cloudinary không trả về thông tin ảnh"));
      return resolve(result);
    });
    upload.once("error", reject);
    upload.end(bytes);
  });
}

export async function uploadPrivateImage(filename, bytes) {
  if (hasCloudinaryConfig()) return uploadCloudImage("private", filename, bytes, "authenticated");
  if (process.env.NODE_ENV === "production") throw new Error("Thiếu cấu hình Cloudinary");
  imageKey("private", filename);
  await mkdir(uploadsDirectory, { recursive: true });
  await writeFile(path.join(uploadsDirectory, filename), bytes, { flag: "wx" });
}

export async function readPrivateImage(filename) {
  const { publicId, format } = imageKey("private", filename);
  try {
    // Preserve reads of images stored locally before Cloudinary was configured.
    return await readFile(path.join(uploadsDirectory, filename));
  } catch (error) {
    if (error.code !== "ENOENT" || !hasCloudinaryConfig()) throw error;
  }
  const signedUrl = cloudinary.url(publicId, {
    resource_type: "image", type: "authenticated", secure: true, sign_url: true, format,
  });
  const response = await fetch(signedUrl, { signal: AbortSignal.timeout(15_000), redirect: "error" });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    const error = new Error("Không tải được ảnh từ Cloudinary");
    if (response.status === 404) error.code = "ENOENT";
    throw error;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > privateImageLimit) throw new Error("Ảnh Cloudinary vượt giới hạn");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

export async function removePrivateImage(filename) {
  const { publicId } = imageKey("private", filename);
  if (hasCloudinaryConfig()) {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image", type: "authenticated", invalidate: true, timeout: 15_000,
    });
    if (!["ok", "not found"].includes(result?.result)) throw new Error("Cloudinary chưa xóa ảnh");
  }
  await unlink(path.join(uploadsDirectory, filename)).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
}

export async function storePublicImage(folder, filename, bytes) {
  if (hasCloudinaryConfig()) {
    const result = await uploadCloudImage(folder, filename, bytes, "upload");
    if (!result.secure_url) throw new Error("Cloudinary không trả về URL ảnh");
    return result.secure_url;
  }
  if (process.env.NODE_ENV === "production") throw new Error("Thiếu cấu hình Cloudinary");
  imageKey(folder, filename);
  const directory = path.join(uploadsDirectory, folder);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), bytes, { flag: "wx" });
  const publicPaths = { avatars: "/avatars", themes: "/theme-images", creator: "/creator-images" };
  return `${publicPaths[folder]}/${filename}`;
}

export function redirectLegacyPublicImage(folder) {
  return (req, res, next) => {
    const filename = req.path.slice(1);
    if (!hasCloudinaryConfig() || !isImageFilename(filename)) return next();
    const { publicId, format } = imageKey(folder, filename);
    const url = cloudinary.url(publicId, { resource_type: "image", secure: true, format });
    return res.redirect(302, url);
  };
}

export function sendPrivateImage(res, filename, image) {
  res.set({
    "Content-Type": contentTypes[path.extname(filename).slice(1).toLowerCase()],
    "Content-Length": image.length,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });
  return res.status(200).send(image);
}
