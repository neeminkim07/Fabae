import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { XMLParser } from "fast-xml-parser";
import { CreatorError } from "./creatorProductService.js";

export const fileFields = ["code","name","categoryName","imagePath","assetValue","quantity","unit","price","description","active"];
const escape = (value) => String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: false, trimValues: false });
const array = (value) => value === undefined ? [] : Array.isArray(value) ? value : [value];
const stringValue = (value) => {
  if (value == null) return "";
  if (typeof value !== "object") return String(value);
  if (value["#text"] !== undefined) return String(value["#text"]);
  if (value.t !== undefined) return stringValue(value.t);
  if (value.r !== undefined) return array(value.r).map(stringValue).join("");
  return "";
};
export function writeProductFile(format, rows) {
  const records = rows.map((row) => Object.fromEntries(fileFields.map((key) => [key, row[key] ?? ""])));
  if (format === "json") return Buffer.from(JSON.stringify(records, null, 2));
  if (format === "xml") return Buffer.from('<?xml version="1.0" encoding="UTF-8"?><products>' + records.map((r) => "<product>" + fileFields.map((k) => "<" + k + ">" + escape(r[k]) + "</" + k + ">").join("") + "</product>").join("") + "</products>");
  if (format !== "xlsx") throw new CreatorError("Định dạng không hợp lệ");
  const cells = [fileFields, ...records.map((r) => fileFields.map((k) => r[k]))];
  const sheet = '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
    cells.map((row, i) => '<row r="' + (i+1) + '">' + row.map((v, j) => '<c r="' + String.fromCharCode(65+j) + (i+1) + '" t="inlineStr"><is><t xml:space="preserve">' + escape(v) + "</t></is></c>").join("") + "</row>").join("") + "</sheetData></worksheet>";
  const files = {
    "[Content_Types].xml": '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml": '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Products" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels": '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    "xl/worksheets/sheet1.xml": sheet,
  };
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([k,v]) => [k,strToU8(v)]))));
}
export function readProductFile(name, buffer) {
  const extension = String(name).split(".").pop().toLowerCase();
  try {
    let rows;
    if (extension === "json") rows = JSON.parse(buffer.toString("utf8"));
    else if (extension === "xml") rows = array(parser.parse(buffer.toString("utf8")).products?.product);
    else if (extension === "xlsx") {
      const entries = unzipSync(buffer, { filter: (file) => file.originalSize < 24 * 1024 * 1024 && ["xl/worksheets/sheet1.xml","xl/sharedStrings.xml"].includes(file.name) });
      if (!entries["xl/worksheets/sheet1.xml"]) throw new Error();
      const shared = entries["xl/sharedStrings.xml"] ? array(parser.parse(strFromU8(entries["xl/sharedStrings.xml"])).sst?.si).map(stringValue) : [];
      const sheet = parser.parse(strFromU8(entries["xl/worksheets/sheet1.xml"]));
      const matrix = array(sheet.worksheet?.sheetData?.row).map((row) => {
        const cells = [];
        for (const cell of array(row.c)) {
          const letters = String(cell["@_r"] ?? "").match(/^[A-Z]+/)?.[0] ?? "";
          const index = [...letters].reduce((n,c) => n*26+c.charCodeAt(0)-64,0)-1;
          if (index >= 0 && index < 100) cells[index] = cell["@_t"] === "s" ? shared[Number(cell.v)] ?? "" : stringValue(cell.is ?? cell.v);
        }
        return cells;
      });
      const headers = matrix.shift() ?? [];
      rows = matrix.filter((row) => row.some((v) => String(v).trim())).map((row) => Object.fromEntries(headers.map((k,i) => [k,row[i] ?? ""])));
    } else throw new CreatorError("Chỉ hỗ trợ XLSX, JSON và XML");
    if (!Array.isArray(rows) || !rows.length || rows.length > 5000 || rows.some((r) => !r || typeof r !== "object" || Array.isArray(r))) throw new Error();
    return rows;
  } catch (error) {
    if (error instanceof CreatorError) throw error;
    throw new CreatorError("Không đọc được file hoặc số dòng không hợp lệ");
  }
}
