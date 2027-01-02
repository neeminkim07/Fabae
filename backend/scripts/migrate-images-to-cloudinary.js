import dotenv from "dotenv";
import path from "node:path";
import { readdir, readFile } from "node:fs/promises";
import { uploadsDirectory } from "../src/middlewares/messageImageUpload.js";
import { configureCloudinary, hasCloudinaryConfig, isImageFilename, storePublicImage, uploadPrivateImage } from "../src/services/imageStorage.js";

dotenv.config({ quiet: true });
const root = process.argv[2] ? path.resolve(process.argv[2]) : uploadsDirectory;

async function migrateDirectory(directory, upload, optional = false) {
  const files = await readdir(directory, { withFileTypes: true }).catch((error) => {
    if (optional && error.code === "ENOENT") return [];
    throw error;
  });
  let migrated = 0;
  let failed = 0;
  for (const file of files) {
    if (!file.isFile() || !isImageFilename(file.name)) continue;
    try {
      await upload(file.name, await readFile(path.join(directory, file.name)));
      migrated += 1;
    } catch (error) {
      console.error(`Không chuyển được ${file.name} (${error.http_code ?? error.code ?? "lỗi lưu trữ"})`);
      failed += 1;
    }
  }
  return { migrated, failed };
}

try {
  if (!hasCloudinaryConfig()) throw new Error("Đặt đủ ba biến CLOUDINARY_* trước khi chuyển ảnh.");
  configureCloudinary();
  const privateImages = await migrateDirectory(root, uploadPrivateImage);
  console.log(`Ảnh riêng tư đã có trên Cloudinary: ${privateImages.migrated}`);
  let failures = privateImages.failed;
  for (const folder of ["avatars", "themes"]) {
    const images = await migrateDirectory(path.join(root, folder),
      (filename, bytes) => storePublicImage(folder, filename, bytes), true);
    console.log(`Ảnh ${folder} đã có trên Cloudinary: ${images.migrated}`);
    failures += images.failed;
  }
  if (failures) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
