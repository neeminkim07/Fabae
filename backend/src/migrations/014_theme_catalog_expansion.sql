ALTER TABLE theme_store_items
  DROP CONSTRAINT IF EXISTS theme_store_items_scene_check;

ALTER TABLE theme_store_items
  ADD CONSTRAINT theme_store_items_scene_check
  CHECK (scene IN ('fashion','tech','nature','beauty','sport','sakura','tet','christmas','summer','halloween','valentine','racing','cyber','forest','gothic','winter'));

UPDATE theme_store_items
SET name='Sport Energy', category='Thể thao',
    description='Sắc cam bứt tốc và xanh dương lạnh cho một nhịp điệu thể thao đầy năng lượng.',
    story='Đường chạy mở ra dưới ánh nắng cuối ngày. Những dải cam và xanh chuyển động quanh từng khung nội dung, giữ cảm giác tốc độ nhưng vẫn làm rõ ảnh và cuộc trò chuyện.',
    generation_prompt='Create a premium wide editorial illustration for a sport and active lifestyle social app theme. Bright cobalt blue, vivid orange, white and warm sand. Show a dynamic runner crossing a curved track with sunlight, layered diagonal motion fields and clean breathing room for interface content. Contemporary sports campaign art, energetic but legible, detailed vector and painterly hybrid, no words, no logo, no watermark, no emoji.',
    preset_id='sunset', scene='sport', artwork_url='/theme-artworks/sport.svg', sort_order=5, featured=TRUE
WHERE code='TH-RACING';

UPDATE theme_store_items
SET name='Neon Tech', category='Công nghệ',
    description='Cyan điện, xanh cobalt và tím neon trong một không gian công nghệ tương lai.',
    story='Mặt kính và kim loại phản chiếu những đường cyan, tím và xanh điện. Các khung giao diện gọn, sắc nét, có ánh sáng viền vừa đủ để giữ nội dung ở vị trí trung tâm.',
    generation_prompt='Create a premium wide futuristic technology illustration for a social app theme. Electric cyan, cobalt blue, violet and crisp white. A refined laptop and smartphone on a luminous geometric platform, glass reflections, precise neon edge lighting, deep blue atmosphere and open left-side negative space. Sophisticated product campaign, not a user interface screenshot, no text, no logo, no watermark, no emoji.',
    preset_id='ocean', scene='tech', artwork_url='/theme-artworks/tech.svg', sort_order=2, featured=TRUE
WHERE code='TH-CYBER';

UPDATE theme_store_items
SET name='Nature Fresh', category='Thiên nhiên',
    description='Xanh lá dịu, kem ngà và nắng sớm tạo nên không gian thư thái, gần gũi thiên nhiên.',
    story='Ánh nắng rọi qua tán lá và những đường cong mềm mở ra một khoảng xanh yên tĩnh. Bề mặt sáng, thoáng giúp ảnh, tin nhắn và hồ sơ nổi bật mà không nặng nề.',
    generation_prompt='Create a premium wide botanical illustration for a nature inspired social app theme. Fresh sage, leaf green, ivory and soft sunlight. Layered broad leaves, a sunlit glasshouse and subtle organic curves, calm airy composition with visual depth and open negative space. Modern home and wellness editorial art, no words, no logo, no watermark, no emoji.',
    preset_id='forest', scene='nature', artwork_url='/theme-artworks/nature.svg', sort_order=3, featured=TRUE
WHERE code='TH-FOREST';

UPDATE theme_store_items
SET name='Pastel Fashion', category='Thời trang',
    description='Hồng phấn, lavender và kem tạo nên một không gian thời trang mềm mại, hiện đại.',
    story='Những lớp vải pastel, đường cong của đường băng và ánh sáng dịu tạo thành một bố cục thanh thoát. Giao diện ưu tiên ảnh lớn, khoảng trắng và các góc bo mềm.',
    generation_prompt='Create a premium wide fashion editorial illustration for a pastel fashion social app theme. Blush pink, lavender, creamy white and delicate coral. A graceful runway silhouette, flowing fabric and soft oversized arches, bright daylight, generous negative space for interface content. Modern fashion campaign, polished but friendly, no text, no logo, no watermark, no emoji.',
    preset_id='coral', scene='fashion', artwork_url='/theme-artworks/fashion.svg', sort_order=1, featured=TRUE
WHERE code='TH-GOTHIC';

UPDATE theme_store_items
SET name='Sakura Dream', category='Nhật Bản',
    description='Hoa anh đào, trời xanh và kiến trúc Nhật Bản trong một khung cảnh nhẹ nhàng.',
    story='Cổng gỗ đỏ đứng giữa những lớp núi xanh, cánh anh đào lướt qua nền trời sáng. Các nét trang trí nhỏ giữ vẻ nghệ thuật nhưng không che khuất nội dung.',
    generation_prompt='Create a premium wide Japanese spring illustration for a social app theme. Cherry blossom pink, clear sky blue, warm ivory and restrained vermilion. A Japanese pagoda and torii among layered hills, soft drifting petals, elegant flowing branches, spacious balanced composition. Modern travel editorial painting, no words, no logo, no watermark, no emoji.',
    preset_id='coral', scene='sakura', artwork_url='/theme-artworks/sakura.svg', sort_order=6, featured=TRUE
WHERE code='TH-SAKURA';

UPDATE theme_store_items
SET name='Christmas Wonderland', category='Giáng sinh',
    description='Xanh thông, trắng tuyết và ánh vàng ấm mang không khí Giáng sinh vui tươi.',
    story='Tuyết phủ nhẹ trên những mái nhà và cây thông. Ánh đèn vàng tạo điểm ấm trên nền xanh băng, còn chuyển động tuyết được giữ chậm và tinh tế.',
    generation_prompt='Create a premium wide Christmas winter illustration for a social app theme. Pine green, snowy white, warm champagne gold and a little festive red. A welcoming village, decorated fir tree, wrapped gifts, soft snow and warm window lights. Cheerful modern holiday campaign art, detailed but spacious, no words, no logo, no watermark, no emoji.',
    preset_id='forest', scene='christmas', artwork_url='/theme-artworks/christmas.svg', sort_order=8, featured=TRUE
WHERE code='TH-WINTER';

INSERT INTO theme_store_items(code,name,category,description,story,generation_prompt,preset_id,scene,artwork_url,featured,active,sort_order)
VALUES
 ('TH-BEAUTY','Beauty Luxury','Làm đẹp','Hồng phấn, champagne và ánh vàng nhẹ cho một không gian làm đẹp thanh lịch.','Chai thủy tinh, bề mặt satin và ánh kim champagne tạo cảm giác chỉn chu. Bố cục cân đối, chữ rõ ràng và ảnh được dành nhiều không gian.','Create a premium wide beauty editorial illustration for a luxury beauty social app theme. Powder pink, champagne gold, ivory and soft rose. Elegant glass perfume bottle, cosmetic jar, satin folds and delicate botanical details under warm studio light. Balanced refined composition with open space, no text, no logo, no watermark, no emoji.','sunny','beauty','/theme-artworks/beauty.svg',TRUE,TRUE,4),
 ('TH-TET','Vietnamese Tet','Tết Việt Nam','Đỏ son, vàng ấm và kem ngà kết hợp nét Tết Việt với không khí hiện đại.','Đèn lồng, hoa mai và hoa đào xuất hiện có chọn lọc trên nền đỏ ấm. Những đường viền gợi hoa văn truyền thống nhưng bố cục vẫn thoáng và dễ đọc.','Create a premium wide Vietnamese Lunar New Year illustration for a modern social app theme. Vermilion red, warm gold, ivory, apricot blossoms and subtle peach flowers. Refined lanterns, traditional roof silhouettes and cloud motifs, joyful prosperous mood, modern commercial art with breathing room. No words, no logo, no watermark, no emoji.','sunny','tet','/theme-artworks/tet.svg',TRUE,TRUE,7),
 ('TH-SUMMER','Summer Vibes','Mùa hè','Turquoise, xanh biển và vàng nắng cho một mùa hè tươi sáng, tràn năng lượng.','Sóng biển xếp thành những dải cong mềm dưới nắng. Mảng màu san hô tạo điểm nhấn, còn nền trắng và màu cát giữ trang hiển thị sáng thoáng.','Create a premium wide summer vacation illustration for a social app theme. Turquoise, ocean blue, sunshine yellow, coral and sandy white. Palm fronds, a bright beach, layered curling waves and warm sunlight, youthful travel campaign composition, fresh and airy, no text, no logo, no watermark, no emoji.','ocean','summer','/theme-artworks/summer.svg',TRUE,TRUE,9),
 ('TH-HALLOWEEN','Halloween Night','Halloween','Tím mận, cam bí ngô và ánh trăng tạo nên đêm Halloween vui nhộn, không quá tối.','Trăng sáng, mái tháp xa và những quả bí ngô cách điệu tạo nét bí ẩn dễ thương. Nền tím vẫn có vùng sáng để giao diện không chìm vào màu đen.', 'Create a premium wide playful Halloween illustration for a social app theme. Pumpkin orange, plum purple, moonlit lavender and warm gold. Friendly carved pumpkins, distant whimsical castle, crescent moon and a few small bats against a luminous twilight sky. Charming not scary, keep areas bright enough for interface readability, no text, no logo, no watermark, no emoji.','lavender','halloween','/theme-artworks/halloween.svg',FALSE,TRUE,10),
 ('TH-VALENTINE','Valentine Romance','Valentine','Hồng pastel, đỏ cherry và lavender cho một không gian lãng mạn, ngọt ngào.','Dải ruy băng, hoa hồng và hộp quà được đặt tinh tế trên nền kem sáng. Các đường cong liên kết các khu vực mà vẫn giữ nhịp giao diện gọn gàng.','Create a premium wide Valentine illustration for a romantic social app theme. Blush pink, cherry red, cream and lavender. Refined roses, satin ribbons, elegant gift box and softly layered heart-shaped forms, warm inviting light, modern editorial composition with generous clear space, no text, no logo, no watermark, no emoji.','berry','valentine','/theme-artworks/valentine.svg',FALSE,TRUE,11)
ON CONFLICT (code) DO NOTHING;
