import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, Camera, Check, Eye, Image as ImageIcon, MessageCircle, Moon, Palette, Search, Sparkles, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useThemeStore } from "@/stores/useThemeStore";
import { themeArtworkPath, themeError, themeImage, themeStoreService, type StoreTheme, type ThemeScene } from "@/services/themeStoreService";
import "./theme-store.css";

const themePalettes: Record<ThemeScene, string[]> = {
  fashion: ["#ee78a9", "#d7c3f5", "#fff7f4", "#f2b5c5"],
  tech: ["#00d8f0", "#3378ff", "#8e5cff", "#f1fbff"],
  nature: ["#4e9564", "#a8c889", "#f8f5e8", "#e1bd66"],
  beauty: ["#e994a8", "#d8bb8c", "#fff9f2", "#b66c79"],
  sport: ["#f47d35", "#1978d2", "#f8fbff", "#ffbf63"],
  sakura: ["#ee9fbd", "#9bcce4", "#fff8f3", "#cf576b"],
  tet: ["#c72237", "#e9b94f", "#fff4da", "#7b1d2e"],
  christmas: ["#247d5c", "#d95056", "#f5fbff", "#e4be70"],
  summer: ["#05a9bc", "#40c7d7", "#ffe27a", "#ff8e68"],
  halloween: ["#ed853b", "#7454ae", "#f6dd9a", "#3c315f"],
  valentine: ["#e7769c", "#b93257", "#fff3ed", "#baa4dc"],
  racing: ["#f47d35", "#1978d2", "#f8fbff", "#ffbf63"],
  cyber: ["#00d8f0", "#3378ff", "#8e5cff", "#f1fbff"],
  forest: ["#4e9564", "#a8c889", "#f8f5e8", "#e1bd66"],
  gothic: ["#7454ae", "#3c315f", "#f6dd9a", "#d9c5f1"],
  winter: ["#247d5c", "#d95056", "#f5fbff", "#e4be70"],
};

const applicationAreas = [
  { label: "Chat", detail: "Danh sách bạn bè và cuộc trò chuyện", to: "/chat", icon: MessageCircle },
  { label: "Hồ sơ", detail: "Thông tin cá nhân và cài đặt", to: "/profile", icon: UserRound },
  { label: "Chụp ảnh", detail: "Camera và công cụ chia sẻ", to: "/chat", icon: Camera },
  { label: "Thư viện", detail: "Ảnh và album của bạn", to: "/library", icon: ImageIcon },
];

function Artwork({ theme, className = "" }: { theme: StoreTheme; className?: string }) {
  return <img className={`ts-artwork ${className}`} src={themeImage(themeArtworkPath(theme))} alt={theme.name} loading="lazy" />;
}

export default function ThemeStorePage() {
  const { activeThemeProductId, previewTheme, previewStoreTheme, applyStoreTheme } = useThemeStore();
  const [themes, setThemes] = useState<StoreTheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [category, setCategory] = useState("Tất cả");
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<StoreTheme | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      setThemes(await themeStoreService.list());
    } catch (error) {
      setThemes([]);
      setLoadError(themeError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const categories = useMemo(() => ["Tất cả", ...Array.from(new Set(themes.map((theme) => theme.category))).sort((a, b) => a.localeCompare(b, "vi"))], [themes]);
  const matching = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("vi");
    return themes.filter((theme) =>
      (category === "Tất cả" || theme.category === category)
      && (!term || `${theme.code} ${theme.name} ${theme.category} ${theme.description}`.toLocaleLowerCase("vi").includes(term)),
    );
  }, [themes, category, query]);
  const featured = themes.find((theme) => theme.featured) ?? themes[0];

  const startPreview = (theme: StoreTheme) => {
    previewStoreTheme(theme.presetId, theme.id, theme.name, themeArtworkPath(theme), theme.scene);
    setDetail(null);
  };

  const applyTheme = async (theme: StoreTheme) => {
    applyStoreTheme(theme.presetId, theme.id, themeArtworkPath(theme), theme.scene);
    setDetail(null);
    try {
      await themeStoreService.setActive(theme.id);
      toast.success(`Đã áp dụng ${theme.name}.`);
    } catch (error) {
      toast.error(`Đã áp dụng trên thiết bị này nhưng chưa đồng bộ tài khoản: ${themeError(error)}`);
    }
  };

  return <main className="theme-store">
    {detail ? <section className="ts-detail-page">
      <button className="ts-back" onClick={() => setDetail(null)}><ArrowLeft size={16} /> Quay lại cửa hàng</button>
      <div className="ts-detail-layout">
        <div className="ts-detail-visual">
          <div className={`ts-detail-art ts-scene-${detail.scene}`}>
            <Artwork theme={detail} />
            <div className="ts-detail-art-caption"><span>FABAE THEME · {detail.category}</span><strong>{detail.name}</strong></div>
          </div>
          <section className="ts-application-areas" aria-label="Các khu vực áp dụng theme">
            <div><span className="ts-eyebrow"><Palette size={15} /> ÁP DỤNG TRÊN FABAE</span><h2>Giao diện của bạn, đồng bộ khắp nơi</h2><p>Theme tác động trực tiếp lên các trang và thành phần đang dùng trong ứng dụng.</p></div>
            <div className="ts-area-grid">{applicationAreas.map(({ label, detail: areaDetail, to, icon: Icon }) => <Link key={label} to={to} onClick={() => startPreview(detail)} className="ts-area-link"><span><Icon size={17} /></span><strong>{label}</strong><small>{areaDetail}</small><Eye size={14} className="ts-area-eye" /></Link>)}</div>
          </section>
        </div>
        <div className="ts-detail-info">
          <span className="ts-eyebrow">{detail.category} · FABAE STUDIO</span>
          <h1>{detail.name}</h1>
          <p className="ts-detail-lead">{detail.description}</p>
          <div className="ts-detail-meta"><span>{detail.featured ? "Theme nổi bật" : "Theme Fabae"}</span><strong>Miễn phí</strong><span>Mã: {detail.code}</span></div>
          {detail.story && <p className="ts-detail-story">{detail.story}</p>}
          <div className="ts-palette" aria-label="Bảng màu của theme">{themePalettes[detail.scene].map((color) => <span key={color} style={{ background: color }} title={color} />)}<small>Bảng màu chủ đạo</small></div>
          <div className="ts-detail-actions">
            <Button onClick={() => void applyTheme(detail)}><Check size={16} /> Áp dụng theme</Button>
            <Button variant="outline" onClick={() => startPreview(detail)}><Eye size={16} /> Xem trước trên Fabae</Button>
          </div>
          <aside className="ts-info-box"><strong>Theme thay đổi những gì?</strong><span>Màu nhấn, bề mặt, hình nền và hình dạng của các thành phần giao diện.</span><span>Preview tiếp tục khi bạn mở Chat, Hồ sơ, Camera hoặc Thư viện.</span><span>Bấm “Thoát xem trước” trên thanh thông báo để quay về theme đang dùng.</span></aside>
        </div>
      </div>
    </section> : <>
      <section className="ts-hero">
        <div className="ts-hero-copy">
          <span className="ts-eyebrow"><Sparkles size={15} /> FABAE THEME STORE</span>
          <h1>Không gian mang phong cách của bạn.</h1>
          <p>Chọn một bộ giao diện riêng, xem thử trực tiếp rồi áp dụng cho ứng dụng Fabae.</p>
          <a href="#theme-catalog" className="ts-explore">Khám phá bộ sưu tập <span>→</span></a>
        </div>
        {featured && <button className="ts-hero-art" onClick={() => setDetail(featured)} aria-label={`Khám phá ${featured.name}`}>
          <Artwork theme={featured} />
          <div><span>GIAO DIỆN NỔI BẬT</span><strong>{featured.name}</strong><small>{featured.description}</small></div>
        </button>}
      </section>
      <section id="theme-catalog" className="ts-catalog">
        <div className="ts-catalog-heading"><div><span className="ts-eyebrow">BỘ SƯU TẬP CỦA FABAE</span><h2>Tìm phong cách của bạn</h2><p>{themes.length} theme được quản lý trong cửa hàng. Xem thử trên ứng dụng thật trước khi áp dụng.</p></div><label className="ts-search"><Search size={17} /><input placeholder="Tìm giao diện..." value={query} onChange={(event) => setQuery(event.target.value)} /><kbd>/</kbd></label></div>
        <nav className="ts-categories" aria-label="Lọc theo chủ đề">{categories.map((value) => <button key={value} className={value === category ? "active" : ""} onClick={() => setCategory(value)}>{value}</button>)}</nav>
        {loading ? <div className="ts-empty" role="status">Đang tải bộ sưu tập theme…</div> : loadError ? <div className="ts-empty ts-load-error" role="alert"><Moon size={27} /><strong>Chưa kết nối được cửa hàng theme</strong><span>{loadError}</span><Button variant="outline" onClick={() => void load()}>Thử tải lại</Button></div> : !matching.length ? <div className="ts-empty"><Moon size={27} /><strong>Chưa tìm thấy giao diện</strong><span>Thử từ khóa hoặc danh mục khác nhé.</span></div> : <div className="ts-grid">{matching.map((theme) => <article className={`ts-card ts-card-${theme.scene}`} key={theme.id}>
          <button className={`ts-art ts-scene-${theme.scene}`} onClick={() => setDetail(theme)} aria-label={`Xem chi tiết ${theme.name}`}><Artwork theme={theme} /><span className="ts-art-chip">FABAE THEME</span><span className="ts-feature-flag">{theme.category}</span></button>
          <div className="ts-card-info"><div className="ts-card-title"><div><span>{theme.category}</span><h3>{theme.name}</h3></div>{theme.id === activeThemeProductId && !previewTheme && <span className="ts-current"><Check size={13} /> Đang dùng</span>}{theme.id === previewTheme?.id && <span className="ts-current is-preview"><Eye size={13} /> Đang xem thử</span>}</div>
            <p>{theme.description}</p><div className="ts-card-actions"><strong>Miễn phí</strong><div><Button size="sm" variant="outline" onClick={() => startPreview(theme)}><Eye size={15} /> Xem trước</Button><Button size="sm" onClick={() => void applyTheme(theme)}>{theme.id === activeThemeProductId && !previewTheme ? "Đang dùng" : "Áp dụng"}</Button></div></div>
          </div>
        </article>)}</div>}
      </section>
    </>}
  </main>;
}
