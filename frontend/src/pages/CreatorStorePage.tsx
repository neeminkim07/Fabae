import { useEffect, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Frame, Layers, RefreshCw, Smile, Sparkles, Store, PanelsTopLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { creatorService, creatorError, money, type Category, type Product, type OwnedProduct } from "@/services/creatorService";
import CreatorAssetVisual from "@/components/creator/CreatorAssetVisual";
import "./creator-public.css";

const kinds = { sticker: Smile, frame: Frame, effect: Sparkles, story: PanelsTopLeft };

export function CreatorStorePage({ library = false }: { library?: boolean }) {
  const [products,setProducts] = useState<Product[]>([]);
  const [owned,setOwned] = useState<OwnedProduct[]>([]);
  const [categories,setCategories] = useState<Category[]>([]);
  const [category,setCategory] = useState("");
  const [page,setPage] = useState(1);
  const [total,setTotal] = useState(0);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [libraryError,setLibraryError] = useState(false);
  const [busy,setBusy] = useState(false);
  const [refresh,setRefresh] = useState(0);
  const [selected,setSelected] = useState<Product | null>(null);

  useEffect(() => {
    let live = true;
    void creatorService.publicCategories().then((r) => { if (live) setCategories(r); }).catch(() => {});
    void creatorService.library().then((r) => { if (live) { setOwned(r); setLibraryError(false); } })
      .catch(() => { if (live) setLibraryError(true); });
    return () => { live = false; };
  }, [refresh]);

  useEffect(() => {
    let live = true;
    if (library) { setLoading(false); setError(""); return; }
    setLoading(true); setError("");
    void creatorService.products({ categoryId: category, page: String(page) })
      .then((r) => { if (live) { setProducts(r.items); setTotal(r.total); } })
      .catch(() => { if (live) { setProducts([]); setError("Không tải được danh mục Creator Store."); } })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [library,category,page,refresh]);

  const purchase = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const receipt = await creatorService.purchase(selected.id);
      toast.success("Đã nhận tài nguyên · Phiếu #" + receipt.receiptId);
      setSelected(null); setRefresh((v) => v+1);
    } catch (e) { toast.error(creatorError(e)); }
    finally { setBusy(false); }
  };
  const displayed = library ? owned : products;
  return <main className="creator-public">
    <div className="cp-hero">
      <div className="cp-hero-copy"><span className="cp-eyebrow"><Sparkles size={15}/> Fabae Studio</span>
        <h1>{library ? "Tài nguyên của tôi" : "Creator Store"}</h1>
        <p>{library ? "Bộ sưu tập sticker, khung và hiệu ứng bạn đã nhận." : "Khám phá sticker, khung ảnh, hiệu ứng và mẫu Story cho những bức ảnh của bạn."}</p>
      </div>
      <div className="cp-hero-art" aria-hidden="true"><span>🌻</span><span>✦</span><span>💜</span></div>
    </div>
    <nav className="cp-nav" aria-label="Creator Store">
      <Link to="/creator" aria-current={!library ? "page" : undefined}><Store size={17}/> Cửa hàng</Link>
      <Link to="/creator/library" aria-current={library ? "page" : undefined}><Layers size={17}/> Tài nguyên của tôi</Link>
    </nav>
    {!library && <div className="cp-categories" aria-label="Loại tài nguyên">
      <button aria-pressed={!category} onClick={() => { setCategory(""); setPage(1); }}>Tất cả</button>
      {categories.map((c) => { const Icon = kinds[c.kind]; return <button key={c.id} aria-pressed={category === c.id}
        onClick={() => { setCategory(c.id); setPage(1); }}><Icon size={16}/>{c.name}</button>; })}
    </div>}
    <div className="cp-section-title"><h2>{library ? "Bộ sưu tập" : "Danh mục tài nguyên"}</h2><span>{library ? owned.length : total} mục</span></div>
    {((library && libraryError) || error) ? <div className="cp-empty" role="alert">
      <p>{library ? "Không tải được thư viện cá nhân." : error}</p>
      <Button variant="outline" onClick={() => setRefresh((v) => v+1)}><RefreshCw size={16}/> Thử lại</Button>
    </div> : loading ? <div className="cp-empty" role="status">Đang tải tài nguyên…</div> :
      !displayed.length ? <div className="cp-empty">Chưa có tài nguyên trong mục này.</div> :
      <div className="cp-grid">{displayed.map((p) => {
        const Icon = kinds[p.kind];
        const product = p as Product;
        const has = owned.some((o) => o.id === p.id);
        return <article className={"cp-card cp-" + p.kind} key={p.id}>
          <div className="cp-preview"><CreatorAssetVisual imagePath={p.imagePath} assetValue={p.assetValue} name={p.name} /></div>
          <div className="cp-card-body"><span className="cp-tag"><Icon size={13}/> {p.categoryName}</span>
            <h3>{p.name}</h3><p>{p.description || "Tài nguyên Creator"}</p>
            {!library && <div className="cp-card-footer"><strong>{money(product.price)}</strong>
              <Button size="sm" disabled={has || product.quantity < 1} onClick={() => setSelected(product)}>{has ? "Đã sở hữu" : product.quantity < 1 ? "Hết lượt" : "Nhận"}</Button>
            </div>}
          </div>
        </article>;
      })}</div>}
    {!library && !error && <div className="cp-pagination"><Button variant="outline" disabled={page <= 1} onClick={() => setPage(page-1)}><ArrowLeft size={15}/> Trước</Button>
      <span>Trang {page}</span><Button variant="outline" disabled={page*15 >= total} onClick={() => setPage(page+1)}>Sau <ArrowRight size={15}/></Button></div>}
    {selected && <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="cp-confirm"><h2>{selected.name}</h2><p>Giá niêm yết {money(selected.price)}. Giao dịch mô phỏng, không thu tiền thật.</p>
        <div className="flex gap-2"><Button disabled={busy} onClick={() => void purchase()}>Xác nhận</Button><Button variant="outline" disabled={busy} onClick={() => setSelected(null)}>Hủy</Button></div>
      </div></div>}
  </main>;
}
