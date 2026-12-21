CREATE TABLE theme_store_items (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  story TEXT NOT NULL DEFAULT '',
  preset_id VARCHAR(24) NOT NULL CHECK (preset_id IN ('rainbow','ocean','sunset','mint','berry','sunny','lavender','coral','forest','slate')),
  scene VARCHAR(24) NOT NULL CHECK (scene IN ('racing','cyber','forest','gothic','sakura','winter')),
  artwork_url TEXT NOT NULL DEFAULT '',
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX theme_store_items_public_idx ON theme_store_items(active, featured, sort_order, id);
INSERT INTO theme_store_items(code,name,category,description,story,preset_id,scene,artwork_url,featured,sort_order) VALUES
 ('TH-RACING','Midnight Garage','Đua xe','Một gara đua xe trong đêm, đèn pit phản chiếu trên thân kim loại.','Đêm xuống trên đường đua. Dải đèn pit kéo dài trên nền nhựa đường ướt, chiếc coupe cổ điển đang chờ xuất phát trong làn sương mỏng.','slate','racing','/theme-artworks/racing.svg',TRUE,1),
 ('TH-CYBER','Neon Tokyo','Cyberpunk','Phố tương lai sau mưa với bảng hiệu neon và những tầng nhà chồng lớp.','Một con phố nhỏ ở Tokyo lúc nửa đêm, biển hiệu neon soi xuống mặt đường ướt. Ánh magenta và cyan dẫn mắt qua những lớp kiến trúc dày đặc.','berry','cyber','/theme-artworks/cyber.svg',TRUE,2),
 ('TH-FOREST','Enchanted Forest','Thiên nhiên','Rừng cổ thụ phủ sương, ánh bình minh xuyên qua nhiều tầng lá.','Con đường mòn uốn qua khu rừng cổ. Sương xanh nằm thấp dưới tán cây, một vệt nắng sớm mở ra khoảng sâu giữa những thân gỗ.','forest','forest','/theme-artworks/forest.svg',TRUE,3),
 ('TH-GOTHIC','Gothic Moonkeep','Fantasy','Pháo đài đá trên vách núi, dưới ánh trăng bạc và mây đêm.','Pháo đài cổ nhô khỏi dãy núi, cửa sổ hắt ánh vàng nhỏ. Trăng bạc và mây dày tạo nên một khung cảnh gothic yên tĩnh.','lavender','gothic','/theme-artworks/gothic.svg',TRUE,4),
 ('TH-SAKURA','Sakura at Dawn','Nhật Bản','Cổng gỗ bên triền núi, cánh anh đào bay qua sương sớm.','Ngôi đền gỗ nằm giữa triền núi Nhật Bản. Cành sakura tiền cảnh phủ khung hình, sương mỏng tách các lớp núi xa.','coral','sakura','/theme-artworks/sakura.svg',TRUE,5),
 ('TH-WINTER','Winter Wonderland','Lễ hội','Ngôi làng tuyết dưới cực quang, ánh cửa sổ ấm giữa đêm xanh.','Ngôi làng nhỏ dưới cực quang. Tuyết phủ mái nhà và rừng thông, ánh cửa sổ hổ phách tạo điểm ấm trên nền xanh băng.','ocean','winter','/theme-artworks/winter.svg',TRUE,6);
ALTER TABLE users ADD COLUMN active_theme_id BIGINT REFERENCES theme_store_items(id) ON DELETE SET NULL;
