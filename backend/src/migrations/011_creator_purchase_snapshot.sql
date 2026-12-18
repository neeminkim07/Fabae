ALTER TABLE creator_purchases
  ADD COLUMN IF NOT EXISTS snapshot JSONB;

UPDATE creator_purchases b
SET snapshot = jsonb_build_object(
  'code', p.code,
  'name', b.product_name,
  'imagePath', p.image_path,
  'assetValue', p.asset_value,
  'kind', c.kind,
  'categoryName', c.name,
  'description', p.description
)
FROM creator_products p
JOIN creator_product_categories c ON c.id = p.category_id
WHERE b.product_id = p.id
  AND b.snapshot IS NULL;

ALTER TABLE creator_purchases
  ALTER COLUMN snapshot SET DEFAULT '{}'::jsonb,
  ALTER COLUMN snapshot SET NOT NULL;
