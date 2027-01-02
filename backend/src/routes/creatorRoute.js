import express from "express";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { query, withTransaction } from "../libs/db.js";
import { CreatorError, requireId, listProducts, getProduct, saveProduct, bulkProducts, listCategories, validateProduct, productFilterOptions } from "../services/creatorProductService.js";
import { readProductFile, writeProductFile } from "../services/creatorProductFiles.js";
import { storePublicImage } from "../services/imageStorage.js";
import { getMessageImageExtension, hasValidImageSignature } from "../middlewares/messageImageUpload.js";

const customer = express.Router();
const admin = express.Router();
export const creatorImagesDirectory = fileURLToPath(new URL("../../uploads/creator/", import.meta.url));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } }).single("file");
const handle = (fn) => async (req,res,next) => {
  try { await fn(req,res); }
  catch (error) { if (error instanceof CreatorError) return res.status(error.status).json({ message: error.message }); next(error); }
};
const json = (fn) => handle(async (req,res) => res.json(await fn(req)));
customer.get("/products", json((r) => listProducts(r.query,true)));
customer.get("/products/:id", json((r) => getProduct(r.params.id,true)));
customer.get("/categories", json(() => listCategories()));
customer.get("/library", json(async (r) => (await query(
  `SELECT COALESCE(b.snapshot, '{}'::jsonb) ||
          jsonb_build_object('id',b.product_id::text,'purchasedAt',b.created_at,'purchasePrice',b.price::text) AS item
   FROM creator_purchases b WHERE b.user_id=$1 ORDER BY b.id DESC`, [r.user._id]
)).rows.map((row) => row.item)));
customer.post("/products/:id/purchase", json(async (r) => withTransaction(async (client) => {
  const id = requireId(r.params.id);
  const result = await client.query("SELECT p.*,c.kind,c.name AS category_name FROM creator_products p JOIN creator_product_categories c ON c.id=p.category_id WHERE p.id=$1 AND p.active=TRUE AND p.archived_at IS NULL FOR UPDATE OF p", [id]);
  if (!result.rowCount) throw new CreatorError("Không tìm thấy tài nguyên",404);
  const p = result.rows[0];
  const owned = await client.query("SELECT 1 FROM creator_purchases WHERE user_id=$1 AND product_id=$2", [r.user._id,id]);
  if (owned.rowCount) throw new CreatorError("Bạn đã sở hữu tài nguyên này",409);
  if (p.quantity < 1) throw new CreatorError("Đã hết lượt cấp phép",409);
  const snapshot = { code: p.code, name: p.name, imagePath: p.image_path, assetValue: p.asset_value, kind: p.kind, categoryName: p.category_name, description: p.description };
  let receipt;
  try {
    receipt = await client.query("INSERT INTO creator_purchases(user_id,product_id,product_name,price,snapshot) VALUES($1,$2,$3,$4,$5::jsonb) RETURNING id", [r.user._id,id,p.name,p.price,JSON.stringify(snapshot)]);
  } catch (error) {
    if (error.code === "23505") throw new CreatorError("Tài khoản đã nhận tài nguyên này",409);
    throw error;
  }
  await client.query("UPDATE creator_products SET quantity=quantity-1,updated_at=NOW() WHERE id=$1", [id]);
  return { receiptId: receipt.rows[0].id };
})));
admin.get("/products", json((r) => listProducts(r.query)));
admin.get("/categories", json(() => listCategories()));
admin.get("/products/filter-options", json(() => productFilterOptions()));
admin.post("/products", json((r) => saveProduct(r.body)));
admin.post("/products/image", upload, handle(async (r,res) => {
  const image = r.file;
  const extension = getMessageImageExtension(image?.mimetype);
  if (!extension || !hasValidImageSignature(image.mimetype, image.buffer)) {
    throw new CreatorError("Chọn ảnh JPG, PNG, WebP hoặc GIF hợp lệ");
  }
  const filename = randomUUID() + extension;
  res.json({ imagePath: await storePublicImage("creator", filename, image.buffer) });
}));
admin.post("/products/bulk", json((r) => bulkProducts(r.body.ids,r.body.action)));
admin.get("/products/export", handle(async (r,res) => {
  const format = String(r.query.format || "xlsx"), rows = [];
  const filters = r.query.scope === "all" ? {} : r.query;
  for (let page=1;;page++) {
    const result = await listProducts({ ...filters,page },false,true);
    rows.push(...result.items);
    if (rows.length >= result.total || !result.items.length) break;
  }
  res.attachment("creator-products." + format).send(writeProductFile(format,rows));
}));
admin.get("/products/template", handle(async (r,res) => {
  const format = String(r.query.format || "xlsx");
  res.attachment("creator-template." + format).send(writeProductFile(format,[]));
}));
async function prepareImport(file) {
  if (!file) throw new CreatorError("Chọn file nhập");
  const rows = readProductFile(file.originalname,file.buffer);
  const categories = await listCategories();
  const existing = await query("SELECT code FROM creator_products");
  const codes = new Set(existing.rows.map((p) => p.code)), valid = [], errors = [];
  rows.forEach((row,index) => {
    try {
      const category = categories.find((c) => c.name.toLocaleLowerCase("vi") === String(row.categoryName ?? "").trim().toLocaleLowerCase("vi"));
      if (!category) throw new CreatorError("Loại tài nguyên không tồn tại");
      const p = validateProduct({ ...row, categoryId: category.id, active: row.active === true || ["true","1"].includes(String(row.active).toLowerCase()) });
      if (codes.has(p.code)) throw new CreatorError("Trùng mã sản phẩm");
      codes.add(p.code); valid.push(p);
    } catch (error) { errors.push({ row: index+2,message: error.message }); }
  });
  return { valid, errors, total: rows.length };
}
admin.post("/products/import/preview", upload, handle(async (r,res) => res.json(await prepareImport(r.file))));
admin.post("/products/import", upload, handle(async (r,res) => {
  const preview = await prepareImport(r.file);
  if (preview.errors.length) throw new CreatorError("File còn lỗi");
  await withTransaction(async (client) => { for (const row of preview.valid) await saveProduct(row,null,client); });
  res.json({ count: preview.valid.length });
}));
admin.get("/products/:id", json((r) => getProduct(r.params.id)));
admin.patch("/products/:id", json((r) => saveProduct(r.body,r.params.id)));
admin.delete("/products/:id", json((r) => bulkProducts([r.params.id],"archive")));
export { customer as creatorCustomerRoute, admin as creatorAdminRoute };
