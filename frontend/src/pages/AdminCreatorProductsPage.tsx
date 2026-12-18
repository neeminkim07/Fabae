import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import "./creator-store.css";
import { ChevronLeft, ChevronRight, Columns3, Copy, Download, Eye, Pencil, Plus, Search, Trash2, Triangle, Upload, Smile, Frame, Sparkles, PanelsTopLeft } from "lucide-react";
import { toast } from "sonner";
import CreatorAdminLayout from "@/components/admin/CreatorAdminLayout";
import { AdminDetailPanel } from "@/components/admin/AdminWorkspace";
import CreatorAssetVisual from "@/components/creator/CreatorAssetVisual";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { creatorService, creatorError, money, type Category, type Product, type ProductDraft, type Filters, type FileFormat, type FilterOptions } from "@/services/creatorService";

type Key = keyof Product;
const columns: { key: Key; label: string }[] = [
  { key: "id", label: "ID" }, { key: "code", label: "Mã" }, { key: "name", label: "Tên sản phẩm" },
  { key: "imagePath", label: "Ảnh" }, { key: "categoryName", label: "Loại" }, { key: "quantity", label: "Số lượng" },
  { key: "unit", label: "Đơn vị" }, { key: "price", label: "Giá" }, { key: "description", label: "Mô tả" },
  { key: "active", label: "Trạng thái" }, { key: "createdAt", label: "Ngày tạo" }, { key: "updatedAt", label: "Ngày sửa" },
];
const storageKey = "fabae-creator-columns-v1";
const defaultColumns: Key[] = ["imagePath","name","description","categoryName","active","createdAt"];
const fieldMap: Partial<Record<Key, string>> = { id: "id", code: "code", name: "name", imagePath: "image", categoryName: "categoryId", unit: "unit", description: "description", active: "active" };
const ranges: Partial<Record<Key, [string,string]>> = { quantity: ["minQuantity","maxQuantity"], price: ["minPrice","maxPrice"], createdAt: ["createdFrom","createdTo"], updatedAt: ["updatedFrom","updatedTo"] };
const initialDraft = (categoryId = ""): ProductDraft => ({ code: "", name: "", imagePath: "", assetValue: "", categoryId, quantity: 100, unit: "gói", price: "0", description: "", active: false });
const isLocalFilePath = (value: string) => /^["']?[a-z]:[\\/]/i.test(value.trim());
const date = (value: string) => new Date(value).toLocaleDateString("vi-VN");
const selectClass = "h-9 rounded-md border border-input bg-background px-2 text-sm";

function ProductFilterInput({ column, filters, categories, apply }: { column: Key; filters: Filters; categories: Category[]; apply: (f: Filters) => void }) {
  const key = column === "categoryName" ? "categoryId" : column === "createdAt" ? "createdFrom" :
    column === "updatedAt" ? "updatedFrom" : column === "quantity" ? "minQuantity" : column === "price" ? "minPrice" : fieldMap[column] ?? column;
  const value = filters[key] ?? "";
  const [draft,setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  if (column === "imagePath") return <span className="text-xs text-muted-foreground">—</span>;
  if (column === "categoryName" || column === "active") return <select className="aw-column-input" aria-label={"Lọc " + column} value={value} onChange={(e) => apply({ [key]: e.target.value })}>
    <option value="">Tất cả</option>{(column === "categoryName" ? categories.map((c) => [c.id,c.name]) : [["true","Hoạt động"],["false","Bản nháp"]]).map(([v,label]) => <option key={v} value={v}>{label}</option>)}
  </select>;
  const isDate = column === "createdAt" || column === "updatedAt";
  return <input className="aw-column-input" aria-label={"Lọc " + column} type={isDate ? "date" : column === "price" || column === "quantity" ? "number" : "text"}
    placeholder={column === "price" || column === "quantity" ? "Từ…" : "Lọc…"} value={draft} onChange={(e) => setDraft(e.target.value)}
    onKeyDown={(e) => { if (e.key === "Enter") apply({ [key]: draft, ...(isDate ? { [column === "createdAt" ? "createdTo" : "updatedTo"]: draft } : {}) }); }}
    onBlur={() => { if (draft !== value) apply({ [key]: draft, ...(isDate ? { [column === "createdAt" ? "createdTo" : "updatedTo"]: draft } : {}) }); }} />;
}

const exactFields: Partial<Record<Key, [keyof FilterOptions, string]>> = {
  code: ["code","exactCode"], name: ["name","exactName"], unit: ["unit","exactUnit"], description: ["description","exactDescription"],
};
function ColumnFilter({ column, filters, categories, options, apply }: { column: Key; filters: Filters; categories: Category[]; options: FilterOptions | null; apply: (values: Filters) => void }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Filters>({});
  const exact = exactFields[column];
  const keys = exact ? [exact[0],exact[1]] : ranges[column] ?? [fieldMap[column] ?? column];
  const active = keys.some((key) => Boolean(filters[key]));
  const label = columns.find((c) => c.key === column)?.label;
  const dateRange = column === "createdAt" || column === "updatedAt";
  const choices = column === "categoryName" ? categories.map((c) => [c.id,c.name]) :
    column === "active" ? [["true","Đang bán"],["false","Bản nháp"]] :
    column === "imagePath" ? [["yes","Có ảnh"],["no","Chưa có ảnh"]] : null;
  const commit = (clear = false) => { apply(Object.fromEntries(keys.map((key) => [key, clear ? "" : values[key] ?? ""]))); setOpen(false); };
  return <Popover open={open} onOpenChange={(next) => { if (next) setValues(Object.fromEntries(keys.map((key) => [key, filters[key] ?? ""]))); setOpen(next); }}>
    <PopoverTrigger openOnHover delay={300} closeDelay={350} title={"Lọc " + label} aria-label={"Lọc " + label} className={"inline-flex size-6 items-center justify-center rounded hover:bg-accent focus-visible:opacity-100 " + (active ? "text-primary" : "text-muted-foreground opacity-50 group-hover:opacity-100")}>
      <Triangle className="size-3 rotate-180 fill-current" />
    </PopoverTrigger>
    <PopoverContent align="start" className="w-64">
      <strong>Lọc {label}</strong>
      {exact ? <>
        <select aria-label="Chọn giá trị có sẵn" className={selectClass} value={values[exact[1]] ?? ""} onChange={(e) => setValues({ [exact[0]]: "", [exact[1]]: e.target.value })}>
          <option value="">Chọn giá trị có sẵn</option>{(options?.[exact[0]] ?? []).map((value) => <option key={value} value={value}>{value.slice(0,100)}</option>)}
        </select>
        <Input aria-label="Hoặc nhập nội dung cần tìm" placeholder="Hoặc nhập nội dung" value={values[exact[0]] ?? ""} onChange={(e) => setValues({ [exact[0]]: e.target.value, [exact[1]]: "" })} />
      </> : choices ? <select className={selectClass} value={values[keys[0]] ?? ""} onChange={(e) => setValues({ [keys[0]]: e.target.value })}>
        <option value="">Tất cả</option>{choices.map(([value,label]) => <option key={value} value={value}>{label}</option>)}
      </select> : keys.map((key, i) => <label key={key} className="grid gap-1 text-xs text-muted-foreground">
        {keys.length > 1 ? (i ? "Đến" : "Từ") : "Giá trị"}
        <Input type={dateRange ? "date" : ranges[column] ? "number" : "text"} min={ranges[column] && !dateRange ? 0 : undefined}
          value={values[key] ?? ""} onChange={(e) => setValues({ ...values, [key]: e.target.value })}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } }} />
      </label>)}
      <div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => commit(true)}>Xóa lọc</Button><Button size="sm" onClick={() => commit()}>Áp dụng</Button></div>
    </PopoverContent>
  </Popover>;
}

export default function AdminCreatorProductsPage() {
  const [filters, setFilters] = useState<Filters>({ page: "1", limit: "15" });
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [options, setOptions] = useState<FilterOptions | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [visible, setVisible] = useState<Key[]>(() => {
    try { const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null"); return Array.isArray(saved) && saved.some((k) => columns.some((c) => c.key === k)) ? saved.filter((k) => columns.some((c) => c.key === k)) : defaultColumns; } catch { return defaultColumns; }
  });
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<"new" | "edit" | "view" | "delete" | "import" | null>(null);
  const [current, setCurrent] = useState<Product | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [draft, setDraft] = useState<ProductDraft>(initialDraft());
  const [deleteIds, setDeleteIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof creatorService.preview>> | null>(null);
  const [format, setFormat] = useState<FileFormat>("xlsx");
  const [refresh, setRefresh] = useState(0);
  const sequence = useRef(0);
  const shortcutTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(shortcutTimer.current), []);
  const page = Number(filters.page || 1), limit = Number(filters.limit || 15);
  const reload = () => setRefresh((v) => v+1);
  useEffect(() => {
    void creatorService.categories().then((list) => {
      setCategories(list);
      if (list[0]) setFilters((f) => ({ ...f, categoryId: f.categoryId ?? list[0].id }));
    }).catch((e) => toast.error(creatorError(e)));
  }, []);
  useEffect(() => { let live = true; void creatorService.filterOptions().then((r) => { if (live) setOptions(r); }).catch(() => undefined); return () => { live = false; }; }, [refresh]);
  useEffect(() => {
    let live = true; setLoading(true);
    creatorService.products(filters,true).then((result) => { if (live) { setItems(result.items); setTotal(result.total); } })
      .catch((e) => { if (live) toast.error(creatorError(e)); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [filters, refresh]);
  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(visible)); }, [visible]);
  const shown = useMemo(() => columns.filter((c) => visible.includes(c.key)), [visible]);
  const openNew = useCallback(() => { setCurrent(null); setDraft(initialDraft(filters.categoryId || categories[0]?.id)); setDialog("new"); }, [categories, filters.categoryId]);
  const openProduct = (p: Product, mode: "edit" | "view") => {
    if (mode === "view") { setDetailProduct(p); return; }
    const hasLocalPath = isLocalFilePath(p.imagePath) || isLocalFilePath(p.assetValue);
    setCurrent(p); setDraft({ ...p, imagePath: isLocalFilePath(p.imagePath) ? "" : p.imagePath, assetValue: isLocalFilePath(p.assetValue) ? "" : p.assetValue }); setDialog(mode);
    if (hasLocalPath) toast.info("Bản ghi cũ chứa đường dẫn ảnh trên máy tính. Mình đã bỏ đường dẫn đó; hãy tải ảnh lên lại hoặc chọn emoji rồi lưu.");
  };
  const remove = (ids: string[]) => { setDeleteIds(ids); setDialog("delete"); };
  const copy = async (ids: string[]) => {
    if (!ids.length) return;
    try { const r = await creatorService.bulk(ids,"copy"); toast.success("Đã sao chép " + r.count + " sản phẩm thành bản nháp"); setSelected([]); reload(); }
    catch (e) { toast.error(creatorError(e)); }
  };
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (dialog) return;
      const target = e.target as HTMLElement;
      if (["INPUT","TEXTAREA","SELECT"].includes(target.tagName) || target.isContentEditable) return;
      const key = e.key.toLowerCase();
      window.clearTimeout(shortcutTimer.current);
      if (e.altKey && key === "s") {
        e.preventDefault(); sequence.current = 1;
        const p = selected.length === 1 ? items.find((i) => i.id === selected[0]) : null;
        shortcutTimer.current = window.setTimeout(() => { sequence.current = 0; if (p) openProduct(p,"edit"); }, 700);
        return;
      }
      if (sequence.current === 1 && !e.altKey && key === "h") { e.preventDefault(); sequence.current = 2; return; }
      const command = e.altKey || sequence.current === 2;
      sequence.current = 0;
      if (!command) return;
      if (["n","e","h","d","c"].includes(key)) e.preventDefault();
      if (key === "n") openNew();
      if (key === "e" && selected.length === 1) { const p = items.find((i) => i.id === selected[0]); if (p) openProduct(p,"edit"); }
      if (key === "h" && selected.length === 1) { const p = items.find((i) => i.id === selected[0]); if (p) openProduct(p,"view"); }
      if (key === "d" && selected.length) remove(selected);
      if (key === "c" && selected.length) void copy(selected);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { await creatorService.save(draft, dialog === "edit" ? current?.id : undefined); toast.success("Đã lưu sản phẩm"); setDialog(null); reload(); }
    catch (error) { toast.error(creatorError(error)); } finally { setBusy(false); }
  };
  const deleteProducts = async () => {
    setBusy(true);
    try { const result = await creatorService.bulk(deleteIds,"archive"); toast.success("Đã xóa " + result.count + " sản phẩm khỏi danh sách"); setSelected([]); setDialog(null); reload(); }
    catch (e) { toast.error(creatorError(e)); } finally { setBusy(false); }
  };
  const download = async (template = false, all = false) => {
    try { await creatorService.download(format,filters,template,all); } catch (e) { toast.error(creatorError(e)); }
  };
  const checkFile = async () => {
    if (!file) return; setBusy(true);
    try { setPreview(await creatorService.preview(file)); } catch (e) { toast.error(creatorError(e)); } finally { setBusy(false); }
  };
  const importFile = async () => {
    if (!file) return; setBusy(true);
    try { const result = await creatorService.import(file); toast.success("Đã nhập " + result.count + " sản phẩm"); setDialog(null); reload(); }
    catch (e) { toast.error(creatorError(e)); } finally { setBusy(false); }
  };
  const cell = (p: Product, key: Key) => {
    if (key === "imagePath") return <CreatorAssetVisual imagePath={p.imagePath} assetValue={p.assetValue} name={p.name} />;
    if (key === "active") return <span className={p.active ? "creator-badge" : "creator-badge muted"}>{p.active ? "Hoạt động" : "Bản nháp"}</span>;
    if (key === "price") return money(p.price);
    if (key === "createdAt" || key === "updatedAt") return date(p[key]);
    return String(p[key] || (p[key] === 0 ? 0 : "—"));
  };
  return <CreatorAdminLayout title="Cửa hàng Creator" subtitle="Quản lý Sticker, Khung ảnh, Hiệu ứng và Mẫu Story." onSearch={(value) => {
    setSearch(value); setFilters({ ...filters, search: value, page: "1" }); setSelected([]);
  }}>
    <section className="space-y-4 rounded-2xl border bg-card p-4 shadow-sm">
      <div className="aw-store-tabs" role="tablist" aria-label="Loại tài nguyên">
        {categories.map((c) => {
          const Icon = { sticker: Smile, frame: Frame, effect: Sparkles, story: PanelsTopLeft }[c.kind];
          return <button key={c.id} role="tab" aria-selected={filters.categoryId === c.id} onClick={() => {
            setFilters({ page: "1", limit: String(limit), categoryId: c.id }); setSelected([]); setSearch(""); setDetailProduct(null);
          }}><Icon size={16} />{c.name}</button>;
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setSelected([]); setFilters({ ...filters, search, page: "1" }); }}>
          <Input id="creator-product-search" placeholder="Tìm mã, tên, mô tả" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button variant="outline" aria-label="Tìm kiếm"><Search className="size-4" /></Button>
        </form>
        <Button onClick={openNew}><Plus className="size-4" /> Thêm mới</Button>
        <Button variant="outline" disabled={selected.length !== 1} onClick={() => { const p = items.find((i) => i.id === selected[0]); if (p) openProduct(p,"edit"); }}><Pencil className="size-4" /> Sửa</Button>
        <Button variant="outline" disabled={selected.length !== 1} onClick={() => { const p = items.find((i) => i.id === selected[0]); if (p) openProduct(p,"view"); }}><Eye className="size-4" /> Chi tiết</Button>
        <Button variant="outline" onClick={() => { setFile(null); setPreview(null); setDialog("import"); }}><Upload className="size-4" /> Nhập</Button>
        <select aria-label="Định dạng xuất" className={selectClass} value={format} onChange={(e) => setFormat(e.target.value as FileFormat)}><option value="xlsx">Excel</option><option value="json">JSON</option><option value="xml">XML</option></select>
        <Button variant="outline" onClick={() => void download()}><Download className="size-4" /> Xuất theo lọc</Button>
        <Button variant="outline" onClick={() => void download(false,true)}>Xuất tất cả</Button>
        <Popover><PopoverTrigger className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><Columns3 className="size-4" /> Cột</PopoverTrigger>
          <PopoverContent align="start">{columns.map((c) => <label key={c.key} className="flex items-center gap-2"><input type="checkbox" checked={visible.includes(c.key)} onChange={() => setVisible((v) => v.includes(c.key) ? v.length > 1 ? v.filter((k) => k !== c.key) : v : [...v,c.key])} />{c.label}</label>)}<Button size="sm" variant="outline" onClick={() => setVisible(defaultColumns)}>Đặt lại mặc định</Button></PopoverContent>
        </Popover>
      </div>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Lọc loại tài nguyên" className={selectClass} value={filters.categoryId ?? ""} onChange={(e) => { setFilters({ ...filters, categoryId: e.target.value, page: "1" }); setSelected([]); }}>
          <option value="">Tất cả loại</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="Lọc trạng thái" className={selectClass} value={filters.active ?? ""} onChange={(e) => { setFilters({ ...filters, active: e.target.value, page: "1" }); setSelected([]); }}>
          <option value="">Tất cả trạng thái</option><option value="true">Hoạt động</option><option value="false">Bản nháp</option>
        </select>
        <Button variant="outline" size="sm" onClick={() => { setFilters({ page: "1", limit: String(limit) }); setSearch(""); setSelected([]); }}>Đặt lại</Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>Đã chọn {selected.length}</span>
        <Button size="sm" variant="outline" disabled={!selected.length} onClick={() => void copy(selected)}><Copy className="size-4" /> Sao chép</Button>
        <Button size="sm" variant="outline" disabled={!selected.length} onClick={() => remove(selected)}><Trash2 className="size-4" /> Xóa</Button>
        <Button size="sm" variant="ghost" onClick={() => { setFilters({ page: "1", limit: String(limit) }); setSearch(""); setSelected([]); }}>Xóa mọi bộ lọc</Button>
      </div>
      <div className={detailProduct ? "aw-data-grid" : ""}>
      <div className="aw-table-area">
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/60"><tr>
            <th className="p-3"><input type="checkbox" aria-label="Chọn trang hiện tại" checked={items.length > 0 && items.every((p) => selected.includes(p.id))} onChange={(e) => setSelected(e.target.checked ? items.map((p) => p.id) : [])} /></th>
            {shown.map((c) => <th key={c.key} className="group whitespace-nowrap px-3 py-2"><span className="inline-flex items-center gap-1">{c.label}<ColumnFilter column={c.key} filters={filters} categories={categories} options={options} apply={(values) => { setFilters({ ...filters, ...values, page: "1" }); setSelected([]); }} /></span></th>)}
            <th className="px-3">Thao tác</th>
          </tr><tr className="aw-filter-row"><th />{shown.map((c) => <th key={c.key} className="px-2 py-1.5">
            <ProductFilterInput column={c.key} filters={filters} categories={categories} apply={(values) => { setFilters({ ...filters, ...values, page: "1" }); setSelected([]); }} />
          </th>)}<th /></tr></thead>
          <tbody>{loading ? <tr><td colSpan={shown.length+2} className="p-6">Đang tải…</td></tr> : !items.length ? <tr><td colSpan={shown.length+2} className="p-6">Chưa có sản phẩm phù hợp.</td></tr> :
            items.map((p) => <tr key={p.id} className="border-t hover:bg-muted/30">
              <td className="p-3"><input type="checkbox" aria-label={"Chọn " + p.name} checked={selected.includes(p.id)} onChange={(e) => setSelected((v) => e.target.checked ? [...v,p.id] : v.filter((id) => id !== p.id))} /></td>
              {shown.map((c) => <td key={c.key} className="max-w-64 px-3 py-2" onClick={() => setDetailProduct(p)}>{cell(p,c.key)}</td>)}
              <td className="whitespace-nowrap px-2"><div className="flex">
                <Button size="icon-sm" variant="ghost" aria-label="Xem chi tiết" onClick={() => openProduct(p,"view")}><Eye /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Sửa" onClick={() => openProduct(p,"edit")}><Pencil /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Sao chép" onClick={() => void copy([p.id])}><Copy /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Xóa" onClick={() => remove([p.id])}><Trash2 /></Button>
              </div></td>
            </tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{total} sản phẩm · Trang {page} / {Math.max(1,Math.ceil(total/limit))}</span>
        <div className="flex items-center gap-2">
          <select aria-label="Số dòng mỗi trang" className={selectClass} value={limit} onChange={(e) => { setFilters({ ...filters, limit: e.target.value, page: "1" }); setSelected([]); }}><option value="10">10 / trang</option><option value="15">15 / trang</option></select>
          <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => { setFilters({ ...filters, page: String(page-1) }); setSelected([]); }}><ChevronLeft /></Button>
          <Button variant="outline" size="icon" disabled={page*limit >= total} onClick={() => { setFilters({ ...filters, page: String(page+1) }); setSelected([]); }}><ChevronRight /></Button>
        </div>
      </div>
      </div>
      {detailProduct && <AdminDetailPanel title="Chi tiết tài nguyên" onClose={() => setDetailProduct(null)}>
        <CreatorAssetVisual imagePath={detailProduct.imagePath} assetValue={detailProduct.assetValue} name={detailProduct.name} />
        <strong>{detailProduct.name}</strong>
        <span className={detailProduct.active ? "creator-badge" : "creator-badge muted"}>{detailProduct.active ? "Hoạt động" : "Bản nháp"}</span>
        <dl><dt>Mã</dt><dd>{detailProduct.code}</dd><dt>Loại</dt><dd>{detailProduct.categoryName}</dd>
          <dt>Mô tả</dt><dd>{detailProduct.description || "—"}</dd><dt>Giá</dt><dd>{money(detailProduct.price)}</dd>
          <dt>Ngày tạo</dt><dd>{date(detailProduct.createdAt)}</dd><dt>Lượt còn</dt><dd>{detailProduct.quantity}</dd></dl>
        <div className="aw-detail-actions"><Button size="sm" variant="outline" onClick={() => void copy([detailProduct.id])}><Copy /> Sao chép</Button>
          <Button size="sm" onClick={() => openProduct(detailProduct,"edit")}><Pencil /> Sửa</Button></div>
      </AdminDetailPanel>}
      </div>
      <p className="text-xs text-muted-foreground">Trỏ vào mũi tên ở tiêu đề để chọn điều kiện lọc. Phím tắt · Alt+N thêm, Alt+E sửa, Alt+D xóa, Alt+C sao chép. Có thể dùng chuỗi Alt+S, H, N/E/D/C.</p>
    </section>
    <Dialog open={dialog === "new" || dialog === "edit" || dialog === "view"} onOpenChange={(o) => { if (!o) setDialog(null); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{dialog === "new" ? "Thêm tài nguyên" : dialog === "edit" ? "Cập nhật tài nguyên" : "Chi tiết tài nguyên"}</DialogTitle><DialogDescription>Thông tin tài nguyên trong Creator Store.</DialogDescription></DialogHeader>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          {(["code","name","unit","price","quantity"] as const).map((key) => <label key={key} className="grid gap-1 text-sm">
            {{ code: "Mã sản phẩm", name: "Tên sản phẩm", unit: "Đơn vị", price: "Giá (₫)", quantity: "Số lượng" }[key]}
            <Input disabled={dialog === "view"} required type={key === "quantity" || key === "price" ? "number" : "text"} min={key === "quantity" || key === "price" ? 0 : undefined} step={key === "price" ? "0.01" : key === "quantity" ? "1" : undefined}
              value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: key === "quantity" ? Number(e.target.value) : e.target.value })} />
          </label>)}
          <div className="grid gap-2 text-sm sm:col-span-2">
            <span>Ảnh xem trước trong cửa hàng</span>
            <div className="flex items-center gap-3 rounded-lg border border-border p-3">
              <CreatorAssetVisual imagePath={draft.imagePath} assetValue={draft.assetValue} name={draft.name || "Ảnh xem trước"} className="creator-admin-product-preview" />
              <div className="grid min-w-0 gap-1">
                {dialog !== "view" && <label className="grid gap-1 text-sm">
                  <span className="font-medium">Tải ảnh từ thiết bị (JPG, PNG, WebP hoặc GIF)</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={async (e) => {
                    const image = e.target.files?.[0]; if (!image) return;
                    setBusy(true);
                    try { const result = await creatorService.uploadImage(image); setDraft((d) => ({ ...d, imagePath: result.imagePath })); }
                    catch (error) { toast.error(creatorError(error)); } finally { setBusy(false); e.target.value = ""; }
                  }} />
                </label>}
                <small className="text-muted-foreground">Ảnh này dùng làm hình đại diện ở cửa hàng. Hãy tải tệp lên; đường dẫn kiểu C:\\Users\\… chỉ tồn tại trên máy của bạn nên người khác không xem được.</small>
                {draft.imagePath && dialog !== "view" && <button type="button" className="w-fit text-xs text-destructive underline-offset-4 hover:underline" onClick={() => setDraft((d) => ({ ...d, imagePath: "" }))}>Bỏ ảnh xem trước</button>}
              </div>
            </div>
          </div>
          <label className="grid gap-1 text-sm">Loại tài nguyên<select required disabled={dialog === "view"} className={selectClass} value={draft.categoryId} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value, assetValue: "" })}><option value="">Chọn loại</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="grid gap-1 text-sm sm:col-span-2">Nội dung tài nguyên
            {categories.find((c) => c.id === draft.categoryId)?.kind === "effect" ?
              <select className={selectClass} disabled={dialog === "view"} required={draft.active} value={draft.assetValue} onChange={(e) => setDraft({ ...draft, assetValue: e.target.value })}>
                <option value="">Chọn hiệu ứng</option><option value="warm">Nắng ấm</option><option value="mono">Đen trắng</option><option value="vivid">Rực rỡ</option>
              </select> :
              categories.find((c) => c.id === draft.categoryId)?.kind === "sticker" ?
                <Input disabled={dialog === "view"} required={draft.active} value={draft.assetValue} onChange={(e) => setDraft({ ...draft, assetValue: e.target.value })} placeholder="Nhập hoặc chọn emoji, ví dụ 🌻" /> :
                <Input disabled readOnly required={draft.active} value={draft.assetValue} placeholder="Tải ảnh nội dung ở bên dưới" />}
            <small className="text-muted-foreground">Đây là nội dung được dùng khi áp dụng tài nguyên. Sticker có thể là emoji hoặc ảnh tải lên; khung và mẫu Story dùng ảnh PNG trong suốt; hiệu ứng chọn từ danh sách. Đừng dán đường dẫn C:\\Users\\… vì đó không phải ảnh tải lên. Ảnh xem trước phía trên là ảnh đại diện sản phẩm.</small>
          </label>
          {draft.assetValue && categories.find((c) => c.id === draft.categoryId)?.kind !== "effect" && <div className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm sm:col-span-2">
            <CreatorAssetVisual imagePath={draft.assetValue} assetValue={draft.assetValue} name="Xem trước nội dung tài nguyên" className="creator-admin-product-preview" />
            <span className="text-muted-foreground">Xem trước nội dung sẽ được gửi hoặc áp dụng. Đây là phần khác với ảnh đại diện ở cửa hàng.</span>
          </div>}
          {dialog !== "view" && categories.find((c) => c.id === draft.categoryId)?.kind === "sticker" && <div className="flex flex-wrap gap-1 sm:col-span-2" aria-label="Chọn emoji">
            {["🌻","🐰","🐱","🐼","💗","⭐","🌈","✨","🔥","😂","🎉","🦋","🍓","💜"].map((emoji) =>
              <button key={emoji} type="button" className="rounded-md border px-2 py-1 text-xl hover:bg-muted" onClick={() => setDraft({ ...draft, assetValue: emoji })}>{emoji}</button>)}
          </div>}
          {dialog !== "view" && categories.find((c) => c.id === draft.categoryId)?.kind !== "effect" && <label className="grid gap-1 text-sm sm:col-span-2">Tải ảnh dùng làm nội dung sticker / khung / mẫu Story
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} onChange={async (e) => {
              const image = e.target.files?.[0]; if (!image) return;
              setBusy(true); try { const result = await creatorService.uploadImage(image); setDraft((d) => ({ ...d, assetValue: result.imagePath, imagePath: d.imagePath || result.imagePath })); }
              catch (error) { toast.error(creatorError(error)); } finally { setBusy(false); e.target.value = ""; }
            }} />
          </label>}
          <label className="flex items-center gap-2 text-sm"><input disabled={dialog === "view"} type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> Hoạt động</label>
          <label className="grid gap-1 text-sm sm:col-span-2">Mô tả<Textarea disabled={dialog === "view"} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
          {current && <p className="text-xs text-muted-foreground sm:col-span-2">Tạo {date(current.createdAt)} · Sửa {date(current.updatedAt)}</p>}
          {dialog !== "view" && <DialogFooter className="sm:col-span-2"><Button disabled={busy}>Lưu</Button></DialogFooter>}
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={dialog === "delete"} onOpenChange={(o) => { if (!o) setDialog(null); }}><DialogContent><DialogHeader><DialogTitle>Xóa tài nguyên?</DialogTitle><DialogDescription>{deleteIds.length} tài nguyên sẽ được gỡ khỏi cửa hàng. Lịch sử nhận tài nguyên được giữ lại.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setDialog(null)}>Hủy</Button><Button disabled={busy} onClick={() => void deleteProducts()}>Xác nhận xóa</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={dialog === "import"} onOpenChange={(o) => { if (!o) setDialog(null); }}><DialogContent><DialogHeader><DialogTitle>Nhập sản phẩm</DialogTitle><DialogDescription>Chọn XLSX, JSON hoặc XML theo mẫu. Tối đa 5.000 dòng.</DialogDescription></DialogHeader>
      <Button variant="outline" onClick={() => void download(true)}>Tải mẫu {format.toUpperCase()}</Button>
      <input type="file" accept=".xlsx,.json,.xml" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); }} />
      <Button disabled={!file || busy} onClick={() => void checkFile()}>Xem trước</Button>
      {preview && <div className="max-h-48 overflow-auto text-sm">{preview.total} dòng · {preview.errors.length} lỗi{preview.errors.map((e) => <p key={e.row}>Dòng {e.row}: {e.message}</p>)}</div>}
      <DialogFooter><Button disabled={!preview || !!preview.errors.length || busy} onClick={() => void importFile()}>Xác nhận nhập</Button></DialogFooter>
    </DialogContent></Dialog>
  </CreatorAdminLayout>;
}
