import express from "express";
import multer from "multer";
import { createHmac, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { query } from "../libs/db.js";
import { adminOnly } from "../middlewares/authMiddleware.js";
import { storePublicImage } from "../services/imageStorage.js";
import { getMessageImageExtension, hasValidImageSignature } from "../middlewares/messageImageUpload.js";

const customer = express.Router();
const admin = express.Router();
const imagesDirectory = fileURLToPath(new URL("../../uploads/themes/", import.meta.url));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } }).single("file");
const fields = `id::text AS id,code,name,category,description,story,generation_prompt AS "generationPrompt",preset_id AS "presetId",scene,artwork_url AS "artworkUrl",featured,active,sort_order AS "sortOrder",created_at AS "createdAt"`;
const themeFields = `t.id::text AS id,t.code,t.name,t.category,t.description,t.story,t.generation_prompt AS "generationPrompt",t.preset_id AS "presetId",t.scene,t.artwork_url AS "artworkUrl",t.featured,t.active,t.sort_order AS "sortOrder",t.created_at AS "createdAt"`;
const presets = new Set(["rainbow","ocean","sunset","mint","berry","sunny","lavender","coral","forest","slate"]);
const scenes = new Set(["fashion","tech","nature","beauty","sport","sakura","tet","christmas","summer","halloween","valentine","racing","cyber","forest","gothic","winter"]);
const imageGenerationAttempts = new Map();
const text = (value, max) => String(value ?? "").trim().slice(0,max);
function validate(body, partial = false) {
  const result = {};
  for (const [key,max] of [["code",40],["name",160],["category",80],["description",1200],["story",2400],["generationPrompt",6000],["artworkUrl",1000]]) {
    if (body[key] !== undefined) result[key] = text(body[key],max);
    else if (!partial) result[key] = "";
  }
  if (!partial && (!result.code || !result.name || !result.category)) throw Object.assign(new Error("Mã, tên và danh mục là bắt buộc."),{status:400});
  if (body.presetId !== undefined) {
    if (!presets.has(body.presetId)) throw Object.assign(new Error("Bảng màu không hợp lệ."),{status:400});
    result.presetId = body.presetId;
  } else if (!partial) throw Object.assign(new Error("Hãy chọn bảng màu."),{status:400});
  if (body.scene !== undefined) {
    if (!scenes.has(body.scene)) throw Object.assign(new Error("Phong cách minh họa không hợp lệ."),{status:400});
    result.scene = body.scene;
  } else if (!partial) throw Object.assign(new Error("Hãy chọn phong cách minh họa."),{status:400});
  for (const key of ["featured","active"]) if (body[key] !== undefined) result[key] = Boolean(body[key]);
  if (body.sortOrder !== undefined) result.sortOrder = Number.isFinite(Number(body.sortOrder)) ? Math.trunc(Number(body.sortOrder)) : 0;
  else if (!partial) result.sortOrder = 0;
  return result;
}
const sendError = (res,error) => res.status(error.status || (error.code === "23505" ? 409 : 500)).json({ message: error.code === "23505" ? "Mã theme đã tồn tại." : error.status ? error.message : "Không xử lý được yêu cầu theme." });
const customerList = async (_req,res) => { try { const result = await query(`SELECT ${fields} FROM theme_store_items WHERE active=TRUE ORDER BY featured DESC,sort_order,id`); res.json(result.rows); } catch (e) { sendError(res,e); } };
customer.get("/", customerList);
customer.get("/active", async (req,res) => {
  try { const result=await query(`SELECT ${themeFields} FROM users u JOIN theme_store_items t ON t.id=u.active_theme_id WHERE u.id=$1 AND t.active=TRUE`,[req.user._id]);res.json(result.rows[0]||null); } catch(e) { sendError(res,e); }
});
customer.put("/active", async (req,res) => {
  try { const themeId=String(req.body?.themeId??"");if(!/^\d+$/.test(themeId))return res.status(400).json({message:"Mã giao diện không hợp lệ."});const result=await query(`UPDATE users u SET active_theme_id=t.id FROM theme_store_items t WHERE u.id=$1 AND t.id=$2 AND t.active=TRUE RETURNING ${themeFields}`,[req.user._id,themeId]);if(!result.rowCount)return res.status(404).json({message:"Giao diện này không còn trong cửa hàng."});res.json(result.rows[0]); } catch(e) { sendError(res,e); }
});
admin.use(adminOnly);
admin.get("/", async (_req,res) => { try { const result = await query(`SELECT ${fields} FROM theme_store_items ORDER BY sort_order,id`); res.json(result.rows); } catch (e) { sendError(res,e); } });
admin.post("/", async (req,res) => {
  try { const p=validate(req.body); const result=await query(`INSERT INTO theme_store_items(code,name,category,description,story,generation_prompt,preset_id,scene,artwork_url,featured,active,sort_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING ${fields}`,[p.code,p.name,p.category,p.description,p.story,p.generationPrompt,p.presetId,p.scene,p.artworkUrl,p.featured??false,p.active??true,p.sortOrder]);res.status(201).json(result.rows[0]); } catch(e) { sendError(res,e); }
});
admin.patch("/:id", async (req,res) => {
  try { const p=validate(req.body,true); const mapping={code:"code",name:"name",category:"category",description:"description",story:"story",generationPrompt:"generation_prompt",presetId:"preset_id",scene:"scene",artworkUrl:"artwork_url",featured:"featured",active:"active",sortOrder:"sort_order"};const keys=Object.keys(p);if(!keys.length)return res.status(400).json({message:"Không có thay đổi để lưu."});const values=keys.map(k=>p[k]);values.push(req.params.id);const set=keys.map((k,i)=>`${mapping[k]}=$${i+1}`).join(",");const result=await query(`UPDATE theme_store_items SET ${set},updated_at=NOW() WHERE id=$${values.length} RETURNING ${fields}`,values);if(!result.rowCount)return res.status(404).json({message:"Không tìm thấy theme."});res.json(result.rows[0]); } catch(e) { sendError(res,e); }
});
admin.delete("/:id", async (req,res) => { try { const result=await query("UPDATE theme_store_items SET active=FALSE,updated_at=NOW() WHERE id=$1 RETURNING id::text AS id",[req.params.id]);if(!result.rowCount)return res.status(404).json({message:"Không tìm thấy theme."});res.json({ok:true}); } catch(e) { sendError(res,e); } });
admin.post("/generate-artwork", async (req,res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(503).json({ message: "Thiếu OPENAI_API_KEY trong backend/.env. Hãy cấu hình rồi khởi động lại backend." });
  const prompt = text(req.body?.prompt, 6000);
  if (prompt.length < 30) return res.status(400).json({ message: "Prompt cần mô tả concept theme cụ thể hơn." });
  const userId = String(req.user?.id ?? req.user?._id ?? "admin");
  const now = Date.now();
  const recent = (imageGenerationAttempts.get(userId) ?? []).filter((time) => now - time < 10 * 60 * 1000);
  if (recent.length >= 4) return res.status(429).json({ message: "Đã tạo 4 artwork trong 10 phút. Chờ một chút rồi thử lại." });
  recent.push(now);
  imageGenerationAttempts.set(userId, recent);
  try {
    const response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2",
        prompt,
        size: "2048x1152",
        quality: "high",
        output_format: "webp",
        output_compression: 88,
        safety_identifier: createHmac("sha256", process.env.ACCESS_TOKEN_SECRET || apiKey).update(userId).digest("hex").slice(0, 32),
      }),
    });
    if (!response.ok) {
      console.error("Image API rejected theme artwork request", response.status);
      return res.status(502).json({ message: "Dịch vụ tạo ảnh chưa xử lý được yêu cầu. Kiểm tra model, giới hạn API hoặc xác minh tổ chức." });
    }
    const payload = await response.json();
    const encoded = payload?.data?.[0]?.b64_json;
    if (typeof encoded !== "string") return res.status(502).json({ message: "Dịch vụ AI không trả về artwork." });
    const bytes = Buffer.from(encoded, "base64");
    if (!bytes.length || bytes.length > 16 * 1024 * 1024) return res.status(502).json({ message: "Ảnh tạo ra không hợp lệ hoặc vượt quá giới hạn lưu trữ." });
    const filename = randomUUID() + ".webp";
    res.json({ artworkUrl: await storePublicImage("themes", filename, bytes) });
  } catch (error) {
    console.error("Theme artwork generation failed", error instanceof Error ? error.message : "Unknown error");
    res.status(502).json({ message: "Không kết nối được dịch vụ tạo ảnh. Kiểm tra kết nối mạng của backend rồi thử lại." });
  }
});
admin.post("/image", upload, async (req, res) => {
  const image = req.file;
  const extension = getMessageImageExtension(image?.mimetype);
  if (!extension || extension === ".gif" || !hasValidImageSignature(image.mimetype, image.buffer)) {
    return res.status(400).json({ message: "Chọn ảnh JPG, PNG hoặc WebP hợp lệ." });
  }
  try {
    const filename = randomUUID() + extension;
    res.json({ artworkUrl: await storePublicImage("themes", filename, image.buffer) });
  } catch (error) {
    sendError(res, error);
  }
});
export { customer as themeStoreCustomerRoute, admin as themeStoreAdminRoute, imagesDirectory as themeImagesDirectory };
