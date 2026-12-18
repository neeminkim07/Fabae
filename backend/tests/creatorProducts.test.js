import test from "node:test";
import assert from "node:assert/strict";
import { validateProduct, CreatorError } from "../src/services/creatorProductService.js";
import { readProductFile, writeProductFile } from "../src/services/creatorProductFiles.js";

const sample = { code: "ST01", name: "Hướng dương", categoryName: "Sticker và emoji", imagePath: "/creator/sunflower.svg",
  assetValue: "🌻", quantity: 10, unit: "gói", price: "10000.00", description: "Hoa & ảnh", active: true };
test("creator product validates license quantity, price and asset", () => {
  assert.equal(validateProduct({ ...sample, categoryId: "1" }).assetValue, "🌻");
  assert.throws(() => validateProduct({ ...sample, categoryId: "1", quantity: -1 }), CreatorError);
  assert.throws(() => validateProduct({ ...sample, categoryId: "1", assetValue: "" }), CreatorError);
});
for (const format of ["json","xml","xlsx"]) {
  test(format + " round trip preserves creator assets", () => {
    const [row] = readProductFile("products." + format, writeProductFile(format,[sample]));
    assert.equal(row.name,sample.name);
    assert.equal(row.assetValue,sample.assetValue);
    assert.equal(row.description,sample.description);
  });
}
