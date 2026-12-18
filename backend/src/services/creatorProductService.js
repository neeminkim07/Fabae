import { randomUUID } from "node:crypto";
import { query, withTransaction } from "../libs/db.js";

export class CreatorError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export const requireId = (value) => {
  const id = String(value ?? "");
  if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) throw new CreatorError("Mã không hợp lệ");
  return id;
};
const text = (value, label, max, optional = false) => {
  const result = String(value ?? "").trim();
  if ((!optional && !result) || result.length > max) throw new CreatorError(label + " không hợp lệ");
  return result;
};
export const validateProduct = (body) => {
  const quantity = Number(body.quantity);
  const price = String(body.price ?? "").trim();
  if (body.quantity === "" || !Number.isSafeInteger(quantity) || quantity < 0 || quantity > 2147483647) throw new CreatorError("Số lượng không hợp lệ");
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(price)) throw new CreatorError("Giá không hợp lệ");
  return {
    code: text(body.code, "Mã sản phẩm", 40),
    name: text(body.name, "Tên sản phẩm", 200),
    imagePath: text(body.imagePath, "Đường dẫn ảnh", 2000, true),
    assetValue: text(body.assetValue, "Nội dung tài nguyên", 2000, !body.active),
    categoryId: requireId(body.categoryId),
    quantity, price,
    unit: text(body.unit, "Đơn vị", 30),
    description: text(body.description, "Mô tả", 10000, true),
    active: body.active === true,
  };
};
const selectProduct = 'SELECT p.id, p.code, p.name, p.image_path AS "imagePath", p.asset_value AS "assetValue", p.category_id AS "categoryId", c.name AS "categoryName", c.kind, p.quantity, p.unit, p.price, p.description, p.active, p.created_at AS "createdAt", p.updated_at AS "updatedAt" FROM creator_products p JOIN creator_product_categories c ON c.id = p.category_id';
export async function listProducts(filters = {}, catalog = false, exportAll = false) {
  const values = [];
  const conditions = ["p.archived_at IS NULL"];
  const add = (sql, value) => { values.push(value); conditions.push(sql.replace("?", "$" + values.length)); };
  if (catalog) conditions.push("p.active = TRUE");
  if (filters.id) add("p.id = ?::bigint", requireId(filters.id));
  if (filters.image === "yes") conditions.push("p.image_path <> ''");
  if (filters.image === "no") conditions.push("p.image_path = ''");
  if (filters.search) {
    values.push("%" + String(filters.search).slice(0, 200) + "%");
    const n = "$" + values.length;
    conditions.push("(p.name ILIKE " + n + " OR p.code ILIKE " + n + " OR p.description ILIKE " + n + ")");
  }
  for (const [key, column] of Object.entries({ code: "p.code", name: "p.name", description: "p.description", unit: "p.unit" })) {
    if (filters[key]) add(column + " ILIKE ?", "%" + String(filters[key]).slice(0, 200) + "%");
  }
  for (const [key, column] of Object.entries({ exactCode: "p.code", exactName: "p.name", exactDescription: "p.description", exactUnit: "p.unit" })) {
    if (filters[key]) add(column + " = ?", String(filters[key]).slice(0, 10000));
  }
  if (filters.categoryId) add("p.category_id = ?::bigint", requireId(filters.categoryId));
  if (!catalog && ["true", "false"].includes(String(filters.active))) add("p.active = ?::boolean", filters.active);
  for (const [key, column, operator] of [["minPrice","p.price",">="],["maxPrice","p.price","<="],["minQuantity","p.quantity",">="],["maxQuantity","p.quantity","<="]]) {
    if (filters[key] !== undefined && filters[key] !== "") {
      const number = Number(filters[key]);
      if (!Number.isFinite(number) || number < 0) throw new CreatorError("Điều kiện số không hợp lệ");
      add(column + " " + operator + " ?", number);
    }
  }
  for (const [key, column, operator] of [["createdFrom","p.created_at",">="],["createdTo","p.created_at","<"],["updatedFrom","p.updated_at",">="],["updatedTo","p.updated_at","<"]]) {
    if (filters[key]) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(filters[key]))) throw new CreatorError("Ngày không hợp lệ");
      add(column + " " + operator + " (?::date" + (operator === "<" ? " + interval '1 day'" : "") + ")", filters[key]);
    }
  }
  const page = Math.max(1, Math.min(1000000, Math.trunc(Number(filters.page)) || 1));
  const limit = exportAll ? 5000 : Number(filters.limit) === 10 ? 10 : 15;
  const where = " WHERE " + conditions.join(" AND ");
  const count = await query("SELECT COUNT(*)::int AS total FROM creator_products p" + where, values);
  const rows = await query(selectProduct + where + " ORDER BY p.id DESC LIMIT $" + (values.length + 1) + " OFFSET $" + (values.length + 2), [...values, limit, (page - 1) * limit]);
  return { items: rows.rows, total: count.rows[0].total, page, limit };
}
export async function getProduct(id, catalog = false) {
  const result = await query(selectProduct + " WHERE p.id = $1 AND p.archived_at IS NULL" + (catalog ? " AND p.active = TRUE" : ""), [requireId(id)]);
  if (!result.rowCount) throw new CreatorError("Không tìm thấy sản phẩm", 404);
  return result.rows[0];
}
export async function saveProduct(body, id, client = { query }) {
  const p = validateProduct(body);
  const category = await client.query("SELECT kind FROM creator_product_categories WHERE id=$1", [p.categoryId]);
  if (!category.rowCount) throw new CreatorError("Loại tài nguyên không tồn tại");
  if (p.active) {
    const kind = category.rows[0].kind;
    if (kind === "effect" && !["warm","mono","vivid"].includes(p.assetValue)) throw new CreatorError("Chọn hiệu ứng warm, mono hoặc vivid");
    if (["frame","story"].includes(kind) && !/^(\/|https?:\/\/)/i.test(p.assetValue)) throw new CreatorError("Nhập đường dẫn ảnh tài nguyên");
  }
  const values = [p.code, p.name, p.imagePath, p.categoryId, p.quantity, p.unit, p.price, p.description, p.active, p.assetValue];
  try {
    const result = id
      ? await client.query("UPDATE creator_products SET code=$1,name=$2,image_path=$3,category_id=$4,quantity=$5,unit=$6,price=$7,description=$8,active=$9,asset_value=$10,updated_at=NOW() WHERE id=$11 AND archived_at IS NULL RETURNING id", [...values, requireId(id)])
      : await client.query("INSERT INTO creator_products(code,name,image_path,category_id,quantity,unit,price,description,active,asset_value) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id", values);
    if (!result.rowCount) throw new CreatorError("Không tìm thấy sản phẩm", 404);
    return result.rows[0];
  } catch (error) {
    if (error.code === "23505") throw new CreatorError("Mã sản phẩm đã tồn tại", 409);
    if (error.code === "23503") throw new CreatorError("Loại sản phẩm không tồn tại");
    throw error;
  }
}
export async function bulkProducts(ids, action) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 500) throw new CreatorError("Chọn từ 1 đến 500 sản phẩm");
  const unique = [...new Set(ids.map(requireId))];
  return withTransaction(async (client) => {
    if (action === "archive") {
      const result = await client.query("UPDATE creator_products SET active=FALSE, archived_at=NOW(), updated_at=NOW() WHERE id=ANY($1::bigint[]) AND archived_at IS NULL", [unique]);
      return { count: result.rowCount };
    }
    if (action !== "copy") throw new CreatorError("Thao tác không hợp lệ");
    const result = await client.query(selectProduct + " WHERE p.id=ANY($1::bigint[]) AND p.archived_at IS NULL", [unique]);
    for (const p of result.rows) await saveProduct({ ...p, code: "COPY-" + randomUUID().slice(0, 18), name: (p.name + " (bản sao)").slice(0, 200), active: false }, null, client);
    return { count: result.rowCount };
  });
}
export async function listCategories() {
  return (await query("SELECT id, name, kind FROM creator_product_categories ORDER BY id")).rows;
}
export async function productFilterOptions() {
  const fields = ["code","name","unit","description"];
  const results = await Promise.all(fields.map((field) => query("SELECT DISTINCT " + field + " AS value FROM creator_products WHERE archived_at IS NULL AND " + field + " <> '' ORDER BY " + field + " LIMIT 500")));
  return Object.fromEntries(fields.map((field,index) => [field, results[index].rows.map((row) => row.value)]));
}
export async function addCategory(name) {
  try { return (await query("INSERT INTO creator_product_categories(name) VALUES($1) RETURNING id,name", [text(name, "Tên loại", 100)])).rows[0]; }
  catch (error) { if (error.code === "23505") throw new CreatorError("Loại đã tồn tại", 409); throw error; }
}
