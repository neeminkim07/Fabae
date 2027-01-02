import bcrypt from "bcrypt";
import { XMLBuilder, XMLParser } from "fast-xml-parser";
import { strToU8, unzipSync, zipSync } from "fflate";
import { query, withTransaction } from "../libs/db.js";
import { io } from "../socket/index.js";

const validId = (id) => /^\d{1,19}$/.test(String(id ?? "")) && BigInt(id) > 0n && BigInt(id) <= 9223372036854775807n;
const normalizedAdminNames = () => (process.env.ADMIN_USERNAMES || "").split(",").map((name) => name.trim().toLowerCase()).filter(Boolean);
const safeAccount = (row) => ({
  _id: String(row.id), username: row.username, email: row.email,
  displayName: row.display_name, role: row.role, isSuspended: row.is_suspended,
  createdAt: row.created_at, updatedAt: row.updated_at,
  termsAccepted: Boolean(row.terms_accepted_at),
});
const accountSelect = `SELECT id, username, email, display_name, role, is_suspended, created_at, updated_at, terms_accepted_at FROM users`;
const xmlEscape = (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const columnName = (index) => {
  let result = "";
  for (let current = index + 1; current > 0; current = Math.floor((current - 1) / 26)) result = String.fromCharCode(65 + ((current - 1) % 26)) + result;
  return result;
};
const workbookFile = (headers, rows) => {
  const dataRows = [headers, ...rows];
  const sheetRows = dataRows.map((row, rowIndex) => `<row r="${rowIndex + 1}">${row.map((value, columnIndex) => {
    const address = `${columnName(columnIndex)}${rowIndex + 1}`;
    return `<c r="${address}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
  }).join("")}</row>`).join("");
  const files = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Tai khoan" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`,
  };
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([name, content]) => [name, strToU8(content)]))));
};
const arrayify = (value) => value === undefined || value === null ? [] : Array.isArray(value) ? value : [value];
const spreadsheetRows = (buffer) => {
  // Reject oversized expanded archives before unzipping user-supplied workbooks.
  const endOffset = Math.max(0, buffer.length - 65557);
  let endRecord = -1;
  for (let offset = buffer.length - 22; offset >= endOffset; offset -= 1) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) { endRecord = offset; break; }
  }
  if (endRecord < 0) throw new Error("File Excel không đúng cấu trúc .xlsx");
  const entryCount = buffer.readUInt16LE(endRecord + 10);
  const centralOffset = buffer.readUInt32LE(endRecord + 16);
  if (entryCount > 1000 || centralOffset >= buffer.length) throw new Error("Workbook có cấu trúc không được hỗ trợ");
  let cursor = centralOffset;
  let expandedTotal = 0;
  for (let index = 0; index < entryCount; index += 1) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) throw new Error("Workbook có cấu trúc không hợp lệ");
    const expandedSize = buffer.readUInt32LE(cursor + 24);
    const filenameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    if (expandedSize === 0xffffffff) throw new Error("Workbook kích thước ZIP64 chưa được hỗ trợ");
    expandedTotal += expandedSize;
    if (expandedTotal > 20 * 1024 * 1024) throw new Error("Nội dung giải nén vượt giới hạn 20 MB");
    cursor += 46 + filenameLength + extraLength + commentLength;
  }
  const files = unzipSync(new Uint8Array(buffer));
  const readXml = (name) => {
    if (!files[name]) throw new Error("Workbook thiếu thành phần " + name);
    return new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false, trimValues: false }).parse(new TextDecoder().decode(files[name]));
  };
  const workbook = readXml("xl/workbook.xml");
  const sheet = arrayify(workbook?.workbook?.sheets?.sheet)[0];
  const relationId = sheet?.["@r:id"];
  const relationships = readXml("xl/_rels/workbook.xml.rels");
  const relationship = arrayify(relationships?.Relationships?.Relationship).find((item) => item?.["@Id"] === relationId);
  const target = relationship?.["@Target"];
  if (!target || target.split(/[\\/]/).includes("..")) throw new Error("Không tìm thấy worksheet hợp lệ");
  const sheetPath = target.startsWith("/") ? target.slice(1) : target.startsWith("xl/") ? target : `xl/${target}`;
  const sheetXml = readXml(sheetPath)?.worksheet?.sheetData;
  const workbookStrings = files["xl/sharedStrings.xml"] ? readXml("xl/sharedStrings.xml")?.sst?.si : [];
  const sharedStrings = arrayify(workbookStrings).map((item) => {
    if (typeof item === "string") return item;
    const inlineText = item?.t;
    if (inlineText !== undefined) return String(inlineText);
    return arrayify(item?.r).map((run) => String(run?.t ?? "")).join("");
  });
  const rows = arrayify(sheetXml?.row).map((row) => {
    const values = {};
    for (const cell of arrayify(row?.c)) {
      if (cell?.f !== undefined) continue;
      const address = String(cell?.["@r"] ?? "");
      const column = address.match(/^[A-Z]+/)?.[0];
      if (!column) continue;
      const type = cell?.["@t"];
      const raw = cell?.v;
      let value = raw === undefined ? "" : String(raw);
      if (type === "s") value = sharedStrings[Number(raw)] ?? "";
      if (type === "inlineStr") {
        const inline = cell?.is;
        value = inline?.t !== undefined ? String(inline.t) : arrayify(inline?.r).map((run) => String(run?.t ?? "")).join("");
      }
      if (type === "b") value = value === "1" ? "true" : "false";
      values[column] = value;
    }
    const rowNumber = Number(row?.["@r"] ?? 0);
    return { rowNumber, values };
  });
  const header = rows.find((row) => row.rowNumber === 1)?.values ?? {};
  const headers = Object.entries(header).sort(([left], [right]) => left.localeCompare(right)).map(([, value]) => value);
  return rows.filter((row) => row.rowNumber > 1).map((row) => Object.fromEntries(headers.map((key, index) => [key, row.values[columnName(index)] ?? ""])));
};

const validateAccount = ({ username, email, displayName, password, acceptedTerms }, { requirePassword = true, requireTerms = true } = {}) => {
  const normalizedUsername = typeof username === "string" ? username.trim().toLowerCase() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const normalizedDisplayName = typeof displayName === "string" ? displayName.trim() : "";
  if (!/^[a-z0-9_.]{3,40}$/.test(normalizedUsername)) return { message: "Username chỉ gồm chữ thường, số, dấu chấm hoặc gạch dưới (3–40 ký tự)" };
  if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return { message: "Email không hợp lệ" };
  if (!normalizedDisplayName || normalizedDisplayName.length > 120) return { message: "Tên hiển thị phải có từ 1 đến 120 ký tự" };
  if (requirePassword && (typeof password !== "string" || password.length < 6 || Buffer.byteLength(password, "utf8") > 72)) return { message: "Mật khẩu phải có ít nhất 6 ký tự và tối đa 72 byte UTF-8" };
  if (!requirePassword && password && (typeof password !== "string" || password.length < 6 || Buffer.byteLength(password, "utf8") > 72)) return { message: "Mật khẩu mới phải có ít nhất 6 ký tự và tối đa 72 byte UTF-8" };
  if (requireTerms && acceptedTerms !== true) return { message: "Chỉ tạo tài khoản khi đã xác nhận người dùng đồng ý Điều khoản và Chính sách bảo mật" };
  if (normalizedAdminNames().includes(normalizedUsername)) return { message: "Username được cấu hình làm admin trong ADMIN_USERNAMES; không thể dùng để tạo/chỉnh sửa tài khoản thường" };
  return { username: normalizedUsername, email: normalizedEmail, displayName: normalizedDisplayName };
};

const listFilters = (input) => {
  const conditions = [];
  const values = [];
  const add = (sql, value) => { values.push(value); conditions.push(sql.replace("?", `$${values.length}`)); };
  const addText = (column, value, operator) => {
    if (!value) return;
    const escaped = value.replace(/[\\%_]/g, "\\$&");
    const pattern = operator === "equals" ? escaped : operator === "startsWith" ? `${escaped}%` : operator === "endsWith" ? `%${escaped}` : `%${escaped}%`;
    add(`${column} ILIKE ? ESCAPE '\\'`, pattern);
  };
  const search = typeof input.q === "string" ? input.q.trim().slice(0, 80) : "";
  if (search) {
    const escaped = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    values.push(escaped);
    conditions.push(`(username ILIKE $${values.length} ESCAPE '\\' OR display_name ILIKE $${values.length} ESCAPE '\\' OR email ILIKE $${values.length} ESCAPE '\\')`);
  }
  addText("username", typeof input.username === "string" ? input.username.trim().slice(0, 40) : "", input.usernameOp);
  addText("email", typeof input.email === "string" ? input.email.trim().slice(0, 254) : "", input.emailOp);
  addText("display_name", typeof input.displayName === "string" ? input.displayName.trim().slice(0, 120) : "", input.displayNameOp);
  if (["user", "admin"].includes(input.role)) add("role = ?", input.role);
  if (["active", "suspended"].includes(input.status)) add("is_suspended = ?", input.status === "suspended");
  if (typeof input.userId === "string" && /^\d{1,19}$/.test(input.userId)) add("id::text = ?", input.userId);
  const createdDate = typeof input.createdDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.createdDate) ? input.createdDate : "";
  if (createdDate && ["on", "before", "after"].includes(input.createdOp)) {
    add(`created_at::date ${input.createdOp === "before" ? "<" : input.createdOp === "after" ? ">" : "="} ?::date`, createdDate);
  }
  return { where: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "", values };
};

export const getAdminAccount = async (req, res) => {
  if (!validId(req.params.userId)) return res.status(400).json({ message: "Mã tài khoản không hợp lệ" });
  try {
    const result = await query(`${accountSelect} WHERE id = $1`, [req.params.userId]);
    if (!result.rows[0]) return res.status(404).json({ message: "Không tìm thấy tài khoản" });
    return res.json({ account: safeAccount(result.rows[0]) });
  } catch (error) {
    console.error("Lỗi khi xem chi tiết tài khoản", error);
    return res.status(500).json({ message: "Không thể xem chi tiết tài khoản" });
  }
};

export const updateAdminAccountRole = async (req, res) => {
  const { userId } = req.params;
  const { role } = req.body ?? {};
  if (!validId(userId) || !["user", "admin"].includes(role)) return res.status(400).json({ message: "Vai trò không hợp lệ" });
  if (String(userId) === String(req.user._id) && role !== "admin") return res.status(400).json({ message: "Bạn không thể tự gỡ quyền admin của mình" });
  try {
    const result = await withTransaction(async (client) => {
      const selected = await client.query("SELECT id, username, role FROM users WHERE id = $1 FOR UPDATE", [userId]);
      const account = selected.rows[0];
      if (!account) return { kind: "missing" };
      if (account.role === role) return { kind: "same", account };
      if (role === "user" && normalizedAdminNames().includes(account.username.toLowerCase())) return { kind: "configured" };
      if (role === "user") {
        const admins = await client.query("SELECT id FROM users WHERE role = 'admin' FOR UPDATE");
        if (admins.rowCount <= 1) return { kind: "last" };
      }
      const updated = await client.query("UPDATE users SET role = $2, updated_at = NOW() WHERE id = $1 RETURNING id, username, role", [userId, role]);
      await client.query("INSERT INTO admin_audit_logs (moderator_id, target_user_id, action, reason) VALUES ($1, $2, 'account_updated', $3)", [req.user._id, userId, `Đổi vai trò @${account.username}: ${account.role} → ${role}`]);
      return { kind: "ok", account: updated.rows[0] };
    });
    if (result.kind === "missing") return res.status(404).json({ message: "Không tìm thấy tài khoản" });
    if (result.kind === "configured") return res.status(400).json({ message: "Tài khoản này được bảo vệ bởi ADMIN_USERNAMES" });
    if (result.kind === "last") return res.status(400).json({ message: "Không thể gỡ quyền admin cuối cùng" });
    if (result.kind === "ok") io.in(`user:${userId}`).disconnectSockets(true);
    return res.json({ message: "Đã cập nhật vai trò", account: safeAccount(result.account) });
  } catch (error) {
    console.error("Lỗi khi đổi vai trò tài khoản", error);
    return res.status(500).json({ message: "Không thể cập nhật vai trò" });
  }
};

export const createAdminAccount = async (req, res) => {
  const validated = validateAccount(req.body ?? {});
  if (validated.message) return res.status(400).json({ message: validated.message });
  try {
    const hashedPassword = await bcrypt.hash(req.body.password, 10);
    const result = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO users (username, email, display_name, hashed_password, terms_accepted_at)
         VALUES ($1, $2, $3, $4, NOW()) RETURNING id, username`,
        [validated.username, validated.email, validated.displayName, hashedPassword],
      );
      const account = inserted.rows[0];
      await client.query("INSERT INTO admin_audit_logs (moderator_id, target_user_id, action, reason) VALUES ($1, $2, 'account_created', $3)", [req.user._id, account.id, `Tạo tài khoản @${account.username}`]);
      return account;
    });
    return res.status(201).json({ message: "Đã tạo tài khoản", account: { _id: String(result.id), username: result.username } });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ message: "Username hoặc email đã tồn tại" });
    console.error("Lỗi khi tạo tài khoản quản trị", error);
    return res.status(500).json({ message: "Không thể tạo tài khoản" });
  }
};

export const updateAdminAccount = async (req, res) => {
  if (!validId(req.params.userId)) return res.status(400).json({ message: "Mã tài khoản không hợp lệ" });
  const body = req.body ?? {};
  const validated = validateAccount({ ...body, password: body.password || undefined }, { requirePassword: false, requireTerms: false });
  if (validated.message) return res.status(400).json({ message: validated.message });
  if (typeof body.password !== "undefined" && body.password !== "" && (typeof body.password !== "string" || body.password.length < 6 || Buffer.byteLength(body.password, "utf8") > 72)) return res.status(400).json({ message: "Mật khẩu mới phải có ít nhất 6 ký tự và tối đa 72 byte UTF-8" });
  if (!body.username && !body.email && !body.displayName && !body.password) return res.status(400).json({ message: "Không có thông tin nào để cập nhật" });
  try {
    const result = await withTransaction(async (client) => {
      const selected = await client.query("SELECT id, username, role FROM users WHERE id = $1 FOR UPDATE", [req.params.userId]);
      const account = selected.rows[0];
      if (!account) return { result: "missing" };
      if (account.role === "admin") return { result: "admin" };
      const username = body.username ? validated.username : account.username;
      const email = body.email ? validated.email : undefined;
      const displayName = body.displayName ? validated.displayName : undefined;
      const fields = [];
      const values = [];
      if (body.username) { values.push(username); fields.push(`username = $${values.length}`); }
      if (email) { values.push(email); fields.push(`email = $${values.length}`); }
      if (displayName) { values.push(displayName); fields.push(`display_name = $${values.length}`); }
      if (body.password) { values.push(await bcrypt.hash(body.password, 10)); fields.push(`hashed_password = $${values.length}`); }
      values.push(req.params.userId);
      await client.query(`UPDATE users SET ${fields.join(", ")}, updated_at = NOW() WHERE id = $${values.length}`, values);
      if (body.password) await client.query("DELETE FROM sessions WHERE user_id = $1", [req.params.userId]);
      await client.query("INSERT INTO admin_audit_logs (moderator_id, target_user_id, action, reason) VALUES ($1, $2, 'account_updated', $3)", [req.user._id, req.params.userId, `Cập nhật tài khoản @${account.username}`]);
      return { result: "ok", username: account.username };
    });
    if (result.result === "missing") return res.status(404).json({ message: "Không tìm thấy tài khoản" });
    if (result.result === "admin") return res.status(400).json({ message: "Không thể chỉnh sửa tài khoản admin được cấu hình từ máy chủ" });
    if (body.password) io.in(`user:${req.params.userId}`).disconnectSockets(true);
    return res.json({ message: "Đã cập nhật tài khoản" });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ message: "Username hoặc email đã tồn tại" });
    console.error("Lỗi khi cập nhật tài khoản quản trị", error);
    return res.status(500).json({ message: "Không thể cập nhật tài khoản" });
  }
};

export const deleteAdminAccounts = async (req, res) => {
  const ids = Array.isArray(req.body?.userIds) ? [...new Set(req.body.userIds.map(String))] : [String(req.params.userId ?? "")];
  if (!ids.length || ids.length > 100 || ids.some((id) => !validId(id))) return res.status(400).json({ message: "Chọn từ 1 đến 100 tài khoản hợp lệ" });
  if (ids.includes(String(req.user._id))) return res.status(400).json({ message: "Không thể xóa tài khoản quản trị đang đăng nhập" });
  try {
    const result = await withTransaction(async (client) => {
      const selected = await client.query("SELECT id, username, role FROM users WHERE id = ANY($1::bigint[]) FOR UPDATE", [ids]);
      if (selected.rows.length !== ids.length) return { result: "missing" };
      if (selected.rows.some((row) => row.role === "admin")) return { result: "admin" };
      for (const account of selected.rows) {
        await client.query("INSERT INTO admin_audit_logs (moderator_id, target_user_id, action, reason) VALUES ($1, $2, 'account_deleted', $3)", [req.user._id, account.id, `Xóa tài khoản @${account.username}`]);
      }
      await client.query("DELETE FROM users WHERE id = ANY($1::bigint[])", [ids]);
      return { result: "ok", usernames: selected.rows.map((row) => row.username) };
    });
    if (result.result === "missing") return res.status(404).json({ message: "Một hoặc nhiều tài khoản không còn tồn tại. Hãy tải lại danh sách." });
    if (result.result === "admin") return res.status(400).json({ message: "Không thể xóa tài khoản admin" });
    for (const id of ids) io.in(`user:${id}`).disconnectSockets(true);
    return res.json({ message: `Đã xóa ${ids.length} tài khoản`, deletedCount: ids.length });
  } catch (error) {
    console.error("Lỗi khi xóa tài khoản quản trị", error);
    return res.status(500).json({ message: "Không thể xóa tài khoản" });
  }
};

const parseAccountFile = async (file) => {
  if (!file?.buffer) throw new Error("Hãy chọn file JSON, XML hoặc Excel (.xlsx) hợp lệ");
  const name = file.originalname.toLowerCase();
  if (name.endsWith(".json")) {
    const parsed = JSON.parse(file.buffer.toString("utf8"));
    return Array.isArray(parsed) ? parsed : parsed.accounts;
  }
  if (name.endsWith(".xml")) {
    const parser = new XMLParser({ ignoreAttributes: true, trimValues: true, parseTagValue: false });
    const parsed = parser.parse(file.buffer.toString("utf8"));
    return parsed?.accounts?.account ? (Array.isArray(parsed.accounts.account) ? parsed.accounts.account : [parsed.accounts.account]) : [];
  }
  if (name.endsWith(".xlsx")) {
    return spreadsheetRows(file.buffer);
  }
  throw new Error("Định dạng chưa hỗ trợ. Chọn .xlsx, .json hoặc .xml");
};

const normalizeImportRows = (rows) => {
  if (!Array.isArray(rows)) throw new Error("File phải chứa danh sách tài khoản");
  if (rows.length < 1 || rows.length > 500) throw new Error("File cần có từ 1 đến 500 tài khoản");
  return rows.map((row) => ({
    username: row?.username,
    email: row?.email,
    displayName: row?.displayName ?? row?.display_name,
    password: row?.password,
    acceptedTerms: row?.acceptedTerms === true || String(row?.acceptedTerms).toLowerCase() === "true" || String(row?.acceptedTerms) === "1",
  }));
};

const validateImportRows = async (rows) => {
  const normalized = normalizeImportRows(rows);
  const usernameSet = new Set();
  const emailSet = new Set();
  const valid = [];
  const results = [];
  for (let index = 0; index < normalized.length; index += 1) {
    const item = normalized[index];
    const checked = validateAccount(item);
    const rowErrors = [];
    if (checked.message) rowErrors.push(checked.message);
    if (checked.username && usernameSet.has(checked.username)) rowErrors.push("Username bị trùng trong file");
    if (checked.email && emailSet.has(checked.email)) rowErrors.push("Email bị trùng trong file");
    if (checked.username) usernameSet.add(checked.username);
    if (checked.email) emailSet.add(checked.email);
    results.push({ row: index + 2, username: checked.username || String(item.username ?? ""), errors: rowErrors });
    if (!rowErrors.length) valid.push({ ...checked, password: item.password });
  }
  if (valid.length) {
    const existing = await query("SELECT username, email FROM users WHERE username = ANY($1::text[]) OR email = ANY($2::text[])", [valid.map((item) => item.username), valid.map((item) => item.email)]);
    const usernameSetExisting = new Set(existing.rows.map((row) => row.username));
    const emailSetExisting = new Set(existing.rows.map((row) => row.email));
    for (let index = 0; index < valid.length; index += 1) {
      const item = valid[index];
      const result = results.find((candidate) => candidate.username === item.username && !candidate.errors.length);
      if (!result) continue;
      if (usernameSetExisting.has(item.username)) result.errors.push("Username đã tồn tại trong hệ thống");
      if (emailSetExisting.has(item.email)) result.errors.push("Email đã tồn tại trong hệ thống");
    }
  }
  return { rows: results, valid: valid.filter((item) => !results.find((candidate) => candidate.username === item.username)?.errors.length) };
};

export const previewAdminAccountImport = async (req, res) => {
  try {
    const parsed = await parseAccountFile(req.file);
    const preview = await validateImportRows(parsed);
    return res.json({ total: preview.rows.length, validCount: preview.valid.length, invalidCount: preview.rows.length - preview.valid.length, rows: preview.rows });
  } catch (error) {
    return res.status(400).json({ message: error.message || "Không thể đọc file nhập" });
  }
};

export const importAdminAccounts = async (req, res) => {
  try {
    const parsed = await parseAccountFile(req.file);
    const preview = await validateImportRows(parsed);
    if (preview.rows.some((row) => row.errors.length)) return res.status(422).json({ message: "File có lỗi. Hãy sửa các dòng được báo rồi nhập lại.", rows: preview.rows });
    await withTransaction(async (client) => {
      for (const account of preview.valid) {
        const hashedPassword = await bcrypt.hash(account.password, 10);
        const inserted = await client.query("INSERT INTO users (username, email, display_name, hashed_password, terms_accepted_at) VALUES ($1, $2, $3, $4, NOW()) RETURNING id, username", [account.username, account.email, account.displayName, hashedPassword]);
        await client.query("INSERT INTO admin_audit_logs (moderator_id, target_user_id, action, reason) VALUES ($1, $2, 'account_created', $3)", [req.user._id, inserted.rows[0].id, `Nhập tài khoản @${inserted.rows[0].username} từ file`]);
      }
    });
    return res.status(201).json({ message: `Đã nhập ${preview.valid.length} tài khoản`, importedCount: preview.valid.length });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ message: "Username hoặc email vừa bị tài khoản khác sử dụng. Hãy tải lại bản xem trước." });
    console.error("Lỗi khi nhập tài khoản quản trị", error);
    return res.status(500).json({ message: "Không thể nhập tài khoản" });
  }
};

export const downloadAdminAccountImportTemplate = async (_req, res) => {
  const headers = ["username", "email", "displayName", "password", "acceptedTerms"];
  res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").attachment("fabae-account-import-template.xlsx");
  return res.send(workbookFile(headers, []));
};

export const exportAdminAccounts = async (req, res) => {
  try {
    const { where, values } = listFilters(req.query);
    const count = await query(`SELECT COUNT(*)::text AS total FROM users ${where}`, values);
    if (Number(count.rows[0].total) > 10000) return res.status(413).json({ message: "Bộ lọc có hơn 10.000 tài khoản. Hãy thu hẹp bộ lọc trước khi xuất." });
    const result = await query(`${accountSelect} ${where} ORDER BY created_at DESC, id DESC LIMIT 10000`, values);
    const accounts = result.rows.map((row) => ({ userId: String(row.id), username: row.username, email: row.email, displayName: row.display_name, role: row.role, status: row.is_suspended ? "suspended" : "active", createdAt: new Date(row.created_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString(), termsAccepted: Boolean(row.terms_accepted_at) }));
    const format = String(req.query.format || "xlsx").toLowerCase();
    if (format === "json") {
      res.type("application/json").attachment("fabae-accounts.json");
      return res.send(JSON.stringify({ accounts }, null, 2));
    }
    if (format === "xml") {
      const builder = new XMLBuilder({ format: true, ignoreAttributes: false, suppressEmptyNode: true });
      res.type("application/xml").attachment("fabae-accounts.xml");
      return res.send(builder.build({ accounts: { account: accounts.map((account) => Object.fromEntries(Object.entries(account).map(([key, value]) => [key, String(value)]))) } }));
    }
    if (format !== "xlsx") return res.status(400).json({ message: "Định dạng xuất không hợp lệ" });
    const headers = ["userId", "username", "email", "displayName", "role", "status", "createdAt", "updatedAt", "termsAccepted"];
    res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").attachment("fabae-accounts.xlsx");
    return res.send(workbookFile(headers, accounts.map((account) => headers.map((header) => account[header]))));
  } catch (error) {
    console.error("Lỗi khi xuất danh sách tài khoản", error);
    return res.status(500).json({ message: "Không thể xuất danh sách tài khoản" });
  }
};
