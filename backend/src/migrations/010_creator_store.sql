CREATE TABLE creator_product_categories (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  kind VARCHAR(20) NOT NULL UNIQUE CHECK (kind IN ('sticker','frame','effect','story'))
);
INSERT INTO creator_product_categories(name,kind) VALUES
 ('Sticker và emoji','sticker'), ('Khung ảnh','frame'), ('Hiệu ứng','effect'), ('Mẫu Story','story');
CREATE TABLE creator_products (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  image_path TEXT NOT NULL DEFAULT '',
  asset_value TEXT NOT NULL DEFAULT '',
  category_id BIGINT NOT NULL REFERENCES creator_product_categories(id),
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  unit VARCHAR(30) NOT NULL,
  price NUMERIC(14,2) NOT NULL CHECK (price >= 0),
  description TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT FALSE,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX creator_products_category_idx ON creator_products(category_id);
CREATE TABLE creator_purchases (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  product_id BIGINT NOT NULL REFERENCES creator_products(id),
  product_name VARCHAR(200) NOT NULL,
  price NUMERIC(14,2) NOT NULL,
  snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id,product_id)
);
INSERT INTO creator_products(code,name,image_path,asset_value,category_id,quantity,unit,price,description,active)
SELECT v.code,v.name,v.image,v.asset,c.id,100,'gói',v.price,v.description,TRUE
FROM (VALUES
 ('ST001','Hướng dương','/creator/sunflower.svg','🌻','sticker',0,'Sticker hoa hướng dương'),
 ('FR001','Viền ánh trăng','/creator/moon-frame.svg','/creator/moon-frame.svg','frame',15000,'Khung trong suốt màu tím'),
 ('FX001','Nắng ấm','/creator/warm.svg','warm','effect',10000,'Tông màu ấm cho ảnh'),
 ('STY001','Story hoàng hôn','/creator/story.svg','/creator/story.svg','story',20000,'Mẫu viền Story hoàng hôn')
) AS v(code,name,image,asset,kind,price,description)
JOIN creator_product_categories c ON c.kind=v.kind;
