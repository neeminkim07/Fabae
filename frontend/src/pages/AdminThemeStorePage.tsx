import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Ban, Check, ChevronLeft, ChevronRight, Eye, Image as ImageIcon, Layers, Pencil, Plus, RefreshCw, Search, Sparkles, Star, Store, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminWorkspace } from "@/components/admin/AdminWorkspace";
import { themeArtworkPath, themeError, themeImage, themeStoreService, type StoreTheme, type ThemeDraft, type ThemePreset, type ThemeScene } from "@/services/themeStoreService";
import "./admin-theme-store.css";

const presets:ThemePreset[]=["slate","berry","forest","lavender","coral","ocean","sunny","mint","sunset","rainbow"];
const scenes:ThemeScene[]=["fashion","tech","nature","beauty","sport","sakura","tet","christmas","summer","halloween","valentine"];
const sceneLabels:Record<ThemeScene,string>={fashion:"Pastel Fashion",tech:"Neon Tech",nature:"Nature Fresh",beauty:"Beauty Luxury",sport:"Sport Energy",sakura:"Sakura Dream",tet:"Tết Việt Nam",christmas:"Christmas Wonderland",summer:"Summer Vibes",halloween:"Halloween Night",valentine:"Valentine Romance",racing:"Racing (cũ)",cyber:"Cyberpunk (cũ)",forest:"Forest (cũ)",gothic:"Gothic (cũ)",winter:"Winter (cũ)"};
const blank:ThemeDraft={code:"",name:"",category:"",description:"",story:"",generationPrompt:"",presetId:"coral",scene:"fashion",artworkUrl:"",featured:false,active:true,sortOrder:0};
const makeImagePrompt=(item:ThemeDraft)=>`Create a premium 16:9 cinematic artwork for the Fabae theme ${item.name||"New Theme"}. Category: ${item.category||"original concept"}. Scene: ${item.story||item.description||item.scene}. Art direction: a richly detailed environment concept painting with clear foreground, middle ground and distance, a strong original focal subject, expressive but controlled lighting, atmospheric depth, and textures appropriate to the scene. Theme palette: ${item.presetId}. Leave some darker visual breathing room on the left for app controls; keep the main subject visible in center or right. Make this an original, production-ready wallpaper artwork, not a UI screenshot. No logo, no brand, no readable text, no watermark, no emoji, no border, no generic gradient, no sparse abstract shapes.`;
const formatDate=(value?:string)=>{if(!value)return "—";const date=new Date(value);return Number.isNaN(date.valueOf())?"—":`${new Intl.DateTimeFormat("vi-VN",{day:"2-digit",month:"2-digit",year:"numeric"}).format(date)}\n${new Intl.DateTimeFormat("vi-VN",{hour:"2-digit",minute:"2-digit",hour12:false}).format(date)}`;};

export default function AdminThemeStorePage(){
  const [items,setItems]=useState<StoreTheme[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [editing,setEditing]=useState<StoreTheme|null>(null);
  const [viewing,setViewing]=useState<StoreTheme|null>(null);
  const [draft,setDraft]=useState<ThemeDraft>(blank);
  const [query,setQuery]=useState("");
  const [category,setCategory]=useState("all");
  const [scene,setScene]=useState("all");
  const [status,setStatus]=useState("all");
  const [sort,setSort]=useState("newest");
  const [selected,setSelected]=useState<string[]>([]);
  const [page,setPage]=useState(1);
  const searchRef=useRef<HTMLInputElement>(null);
  const pageSize=8;
  const load=()=>{setLoading(true);void themeStoreService.manage().then(setItems).catch(e=>toast.error(themeError(e))).finally(()=>setLoading(false));};
  useEffect(()=>{load();},[]);
  useEffect(()=>{const onShortcut=(event:KeyboardEvent)=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();searchRef.current?.focus();}};window.addEventListener("keydown",onShortcut);return()=>window.removeEventListener("keydown",onShortcut);},[]);
  const openNew=()=>{setViewing(null);setEditing(null);setDraft({...blank,generationPrompt:makeImagePrompt(blank),sortOrder:items.length+1});};
  const openEdit=(item:StoreTheme)=>{setViewing(null);setEditing(item);setDraft({...item,generationPrompt:item.generationPrompt||makeImagePrompt(item)});};
  const generateArtwork=async()=>{if(draft.generationPrompt.trim().length<30){toast.error("Viết thêm concept cụ thể rồi hãy tạo artwork.");return;}const prompt=`${draft.generationPrompt.trim()}\nTheme: ${draft.name}. Category: ${draft.category}. Scene: ${draft.scene}. Palette: ${draft.presetId}. Concept: ${draft.story||draft.description}.`;setBusy(true);try{const result=await themeStoreService.generateArtwork(prompt);setDraft(current=>({...current,artworkUrl:result.artworkUrl,generationPrompt:prompt}));toast.success("Đã tạo artwork. Xem thử rồi lưu theme.");}catch(error){toast.error(themeError(error));}finally{setBusy(false);}};
  const save=async()=>{setBusy(true);try{if(editing)await themeStoreService.update(editing.id,draft);else await themeStoreService.create(draft);toast.success(editing?"Đã cập nhật giao diện.":"Đã thêm giao diện vào cửa hàng.");setDraft(blank);setEditing(null);load();}catch(e){toast.error(themeError(e));}finally{setBusy(false);}};
  const flip=async(item:StoreTheme,key:"active"|"featured")=>{try{await themeStoreService.update(item.id,{[key]:!item[key]});load();}catch(e){toast.error(themeError(e));}};
  const archive=async(item:StoreTheme)=>{try{await themeStoreService.archive(item.id);setSelected(current=>current.filter(id=>id!==item.id));toast.success("Đã ẩn giao diện khỏi cửa hàng.");load();}catch(e){toast.error(themeError(e));}};
  const categories=useMemo(()=>Array.from(new Set(items.map(item=>item.category).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"vi")),[items]);
  const filtered=useMemo(()=>{
    const term=query.trim().toLocaleLowerCase("vi");
    const result=items.filter(item=>{
      const matchesTerm=!term||`${item.code} ${item.name} ${item.description} ${item.category}`.toLocaleLowerCase("vi").includes(term);
      return matchesTerm&&(category==="all"||item.category===category)&&(scene==="all"||item.scene===scene)&&(status==="all"||(status==="active"?item.active:!item.active));
    });
    return result.sort((a,b)=>sort==="oldest"?(Date.parse(a.createdAt||"")||a.sortOrder)-(Date.parse(b.createdAt||"")||b.sortOrder):sort==="name"?a.name.localeCompare(b.name,"vi"):(Date.parse(b.createdAt||"")||b.sortOrder)-(Date.parse(a.createdAt||"")||a.sortOrder));
  },[items,query,category,scene,status,sort]);
  const pageCount=Math.max(1,Math.ceil(filtered.length/pageSize));
  const pageStart=Math.max(1,Math.min(page-1,pageCount-2));
  const visible=filtered.slice((page-1)*pageSize,page*pageSize);
  const allVisibleSelected=visible.length>0&&visible.every(item=>selected.includes(item.id));
  useEffect(()=>{if(page>pageCount)setPage(pageCount);},[page,pageCount]);
  const toggleAll=()=>setSelected(current=>allVisibleSelected?current.filter(id=>!visible.some(item=>item.id===id)):[...new Set([...current,...visible.map(item=>item.id)])]);
  const toggleSelected=(id:string)=>setSelected(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id]);
  const hideSelected=async()=>{const batch=items.filter(item=>selected.includes(item.id)&&item.active);if(!batch.length)return;try{await Promise.all(batch.map(item=>themeStoreService.archive(item.id)));toast.success(`Đã ẩn ${batch.length} giao diện.`);setSelected([]);load();}catch(error){toast.error(themeError(error));}};
  const clearFilters=()=>{setQuery("");setCategory("all");setScene("all");setStatus("all");setSort("newest");setPage(1);};
  const closeEditor=()=>{if(!busy){setEditing(null);setDraft(blank);}};
  useEffect(()=>{
    const onShortcut=(event:KeyboardEvent)=>{
      const key=event.key.toLowerCase();
      const target=event.target as HTMLElement;
      const editingField=["INPUT","TEXTAREA","SELECT"].includes(target.tagName)||target.isContentEditable;
      if(event.key==="Escape"){
        if(draft!==blank){event.preventDefault();closeEditor();}
        else if(viewing){event.preventDefault();setViewing(null);}
        return;
      }
      if((event.ctrlKey||event.metaKey)&&key==="k"){event.preventDefault();searchRef.current?.focus();return;}
      if(event.altKey&&event.shiftKey&&!event.ctrlKey&&!event.metaKey&&key==="s"&&draft!==blank){event.preventDefault();if(!busy&&draft.code&&draft.name&&draft.category)void save();return;}
      if(editingField||event.ctrlKey||event.metaKey||event.shiftKey||!event.altKey)return;
      if(key==="n"){event.preventDefault();openNew();}
      if(key==="r"){event.preventDefault();load();}
      if(key==="e"){
        const item=viewing??(selected.length===1?items.find(value=>value.id===selected[0]):undefined);
        if(item){event.preventDefault();openEdit(item);}
      }
      if(key==="d"){
        const targets=items.filter(item=>selected.includes(item.id)&&item.active);
        if(targets.length){event.preventDefault();void hideSelected();}
      }
    };
    window.addEventListener("keydown",onShortcut);return()=>window.removeEventListener("keydown",onShortcut);
  });

  return <AdminWorkspace active="themes" title="Quản lý cửa hàng" subtitle="Quản lý theme, artwork, danh mục và trạng thái hiển thị trong cửa hàng giao diện Fabae." headerRight={<Button className="ats-add" onClick={openNew}><Plus size={16}/> Thêm giao diện</Button>}>
    <section className="ats-stats" aria-label="Thống kê theme">
      <article><span className="ats-stat-icon purple"><Store size={19}/></span><div><strong>{items.length}</strong><small>Tổng giao diện</small></div></article>
      <article><span className="ats-stat-icon green"><Check size={19}/></span><div><strong>{items.filter(item=>item.active).length}</strong><small>Đang hoạt động</small></div></article>
      <article><span className="ats-stat-icon amber"><Ban size={18}/></span><div><strong>{items.filter(item=>!item.active).length}</strong><small>Đang tạm ẩn</small></div></article>
      <article><span className="ats-stat-icon rose"><Star size={18}/></span><div><strong>{items.filter(item=>item.featured).length}</strong><small>Theme nổi bật</small></div></article>
    </section>

    <section className="ats-manager" aria-label="Danh sách giao diện">
      <div className="ats-toolbar">
        <label className="ats-search"><Search size={16}/><input ref={searchRef} value={query} onChange={event=>{setQuery(event.target.value);setPage(1);}} placeholder="Tìm theo tên theme, mã…"/><kbd>Ctrl K</kbd></label>
        <label className="ats-select"><Layers size={15}/><select value={category} onChange={event=>{setCategory(event.target.value);setPage(1);}}><option value="all">Tất cả chủ đề</option>{categories.map(value=><option key={value} value={value}>{value}</option>)}</select></label>
        <label className="ats-select"><ImageIcon size={15}/><select value={scene} onChange={event=>{setScene(event.target.value);setPage(1);}}><option value="all">Tất cả phong cách</option>{scenes.map(value=><option key={value} value={value}>{sceneLabels[value]}</option>)}</select></label>
        <label className="ats-select"><span className="ats-filter-dot"/><select value={status} onChange={event=>{setStatus(event.target.value);setPage(1);}}><option value="all">Tất cả trạng thái</option><option value="active">Đang hoạt động</option><option value="inactive">Đang tạm ẩn</option></select></label>
        <label className="ats-select ats-sort"><span>↕</span><select value={sort} onChange={event=>{setSort(event.target.value);setPage(1);}}><option value="newest">Sắp xếp: Mới nhất</option><option value="oldest">Sắp xếp: Cũ nhất</option><option value="name">Sắp xếp: Tên A–Z</option></select></label>
        <button className="ats-refresh" onClick={load} disabled={loading} aria-label="Làm mới danh sách"><RefreshCw size={16}/></button><button className="ats-reset" onClick={clearFilters} title="Xóa bộ lọc" aria-label="Xóa bộ lọc"><X size={15}/></button>
      </div>
      {selected.length>0&&<div className="ats-bulk"><span>Đã chọn <strong>{selected.length}</strong></span><Button size="sm" variant="outline" onClick={()=>void hideSelected()}><Ban size={14}/> Ẩn giao diện đã chọn</Button><button onClick={()=>setSelected([])}>Bỏ chọn</button></div>}
      <div className="ats-table-scroll"><table className="ats-table"><thead><tr>
        <th className="ats-check-cell"><input type="checkbox" checked={allVisibleSelected} onChange={toggleAll} aria-label="Chọn tất cả trên trang"/></th>
        <th>Mã theme</th><th>Ảnh</th><th>Tên giao diện</th><th>Chủ đề</th><th>Phong cách</th><th>Nổi bật</th><th>Trạng thái</th><th>Ngày tạo</th><th>Thao tác</th>
      </tr></thead><tbody>
        {loading?<tr><td colSpan={10} className="ats-empty">Đang tải danh sách giao diện…</td></tr>:!visible.length?<tr><td colSpan={10} className="ats-empty"><ImageIcon size={23}/><strong>Không tìm thấy giao diện</strong><span>Thử đổi từ khóa hoặc bộ lọc.</span></td></tr>:visible.map(item=><tr key={item.id}>
          <td className="ats-check-cell"><input type="checkbox" checked={selected.includes(item.id)} onChange={()=>toggleSelected(item.id)} aria-label={`Chọn ${item.name}`}/></td>
          <td><code className="ats-code">{item.code}</code></td>
          <td><div className="ats-thumb"><img src={themeImage(themeArtworkPath(item))} alt=""/><span>THEME</span></div></td>
          <td><div className="ats-name"><strong>{item.name}</strong><small>{item.description||"Theme giao diện Fabae"}</small></div></td>
          <td><span className={`ats-category tone-${item.presetId}`}>{item.category}</span></td>
          <td><span className="ats-scene">{sceneLabels[item.scene]}</span></td>
          <td><button className={`ats-feature ${item.featured?"is-featured":""}`} onClick={()=>void flip(item,"featured")} aria-label={`${item.featured?"Bỏ nổi bật":"Đánh dấu nổi bật"}: ${item.name}`}><Star size={14} fill={item.featured?"currentColor":"none"}/>{item.featured?"Nổi bật":"—"}</button></td>
          <td><button className={`ats-status ${item.active?"is-active":"is-paused"}`} onClick={()=>void flip(item,"active")}><span/>{item.active?"Đang hoạt động":"Tạm ẩn"}</button></td>
          <td className="ats-date">{formatDate(item.createdAt)}</td>
          <td><div className="ats-actions"><button onClick={()=>setViewing(item)} aria-label={`Xem ${item.name}`} title="Xem chi tiết"><Eye size={15}/></button><button onClick={()=>openEdit(item)} aria-label={`Sửa ${item.name}`} title="Chỉnh sửa"><Pencil size={15}/></button><button onClick={()=>void archive(item)} aria-label={`Ẩn ${item.name}`} title="Ẩn khỏi cửa hàng"><Trash2 size={15}/></button></div></td>
        </tr>)}
      </tbody></table></div>
      <footer className="ats-table-footer"><span>Hiển thị {filtered.length?((page-1)*pageSize)+1:0}–{Math.min(page*pageSize,filtered.length)} trong tổng số {items.length} giao diện</span><div><button disabled={page<=1} onClick={()=>setPage(value=>Math.max(1,value-1))} aria-label="Trang trước"><ChevronLeft size={16}/></button>{Array.from({length:Math.min(pageCount,3)},(_,index)=>pageStart+index).map(number=><button key={number} className={number===page?"current":""} onClick={()=>setPage(number)}>{number}</button>)}{pageCount>3&&page<pageCount-2&&<span className="ats-page-ellipsis">…</span>}{pageCount>3&&pageCount>pageStart+2&&<button onClick={()=>setPage(pageCount)}>{pageCount}</button>}<button disabled={page>=pageCount} onClick={()=>setPage(value=>Math.min(pageCount,value+1))} aria-label="Trang sau"><ChevronRight size={16}/></button></div></footer>
    </section>

    {(editing!==null||draft!==blank)&&<div className="ats-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)closeEditor();}}>
      <section className="ats-dialog" role="dialog" aria-modal="true" aria-label={editing?"Sửa giao diện":"Thêm giao diện"}>
        <header><div><span>FABAE THEME STORE</span><h2>{editing?"Chỉnh sửa giao diện":"Thêm giao diện mới"}</h2></div><button onClick={closeEditor} aria-label="Đóng"><X size={18}/></button></header>
        <div className="ats-form">
          <label>Mã theme<input value={draft.code} onChange={event=>setDraft({...draft,code:event.target.value})} placeholder="TH-NEW"/></label>
          <label>Tên giao diện<input value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})} placeholder="Tên theme"/></label>
          <label>Danh mục<input value={draft.category} onChange={event=>setDraft({...draft,category:event.target.value})} placeholder="Cyberpunk, Thiên nhiên…"/></label>
          <label>Bảng màu<select value={draft.presetId} onChange={event=>setDraft({...draft,presetId:event.target.value as ThemePreset})}>{presets.map(value=><option key={value} value={value}>{value}</option>)}</select></label>
          <label>Phong cách artwork<select value={draft.scene} onChange={event=>setDraft({...draft,scene:event.target.value as ThemeScene})}>{scenes.map(value=><option key={value} value={value}>{sceneLabels[value]}</option>)}</select></label>
          <label>Thứ tự<input type="number" value={draft.sortOrder} onChange={event=>setDraft({...draft,sortOrder:Number(event.target.value)})}/></label>
          <label className="ats-wide">Mô tả ngắn<textarea value={draft.description} onChange={event=>setDraft({...draft,description:event.target.value})}/></label>
          <label className="ats-wide">Concept chi tiết<textarea value={draft.story} onChange={event=>setDraft({...draft,story:event.target.value})}/></label>
          <label className="ats-wide">Prompt tạo artwork<textarea value={draft.generationPrompt} onChange={event=>setDraft({...draft,generationPrompt:event.target.value})} placeholder="Mô tả môi trường, chủ thể, ánh sáng, bảng màu và bố cục…"/></label>
          <div className="ats-ai-action"><Button type="button" variant="outline" disabled={busy||draft.generationPrompt.trim().length<30} onClick={()=>void generateArtwork()}><Sparkles size={15}/>{busy?"Đang tạo artwork…":"Tạo artwork bằng AI"}</Button><small>Gọi Image API, tạo ảnh 2K. API usage có thể phát sinh phí.</small></div>
          <label className="ats-wide">Artwork thumbnail<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async event=>{const file=event.target.files?.[0];if(!file)return;setBusy(true);try{const result=await themeStoreService.upload(file);setDraft({...draft,artworkUrl:result.artworkUrl});toast.success("Đã tải artwork.");}catch(error){toast.error(themeError(error));}finally{setBusy(false);event.target.value="";}}}/><small>Tối đa 8 MB. Nếu bỏ trống, dùng minh họa theo phong cách đã chọn.</small></label>
          <div className="ats-art-preview"><img src={themeImage(draft.artworkUrl||`/theme-artworks/${draft.scene}.svg`)} alt="Artwork xem trước"/></div>
          <label className="ats-check"><input type="checkbox" checked={draft.featured} onChange={event=>setDraft({...draft,featured:event.target.checked})}/> Theme nổi bật</label>
          <label className="ats-check"><input type="checkbox" checked={draft.active} onChange={event=>setDraft({...draft,active:event.target.checked})}/> Hiển thị trong cửa hàng</label>
        </div>
        <footer><Button variant="outline" disabled={busy} onClick={closeEditor}>Hủy</Button><Button disabled={busy||!draft.code||!draft.name||!draft.category} onClick={()=>void save()}><Check size={15}/>{busy?"Đang lưu…":"Lưu giao diện"}</Button></footer>
      </section>
    </div>}

    {viewing&&<div className="ats-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setViewing(null);}}><section className="ats-view-dialog" role="dialog" aria-modal="true" aria-label={`Chi tiết ${viewing.name}`}>
      <header><span>CHI TIẾT GIAO DIỆN</span><button onClick={()=>setViewing(null)} aria-label="Đóng"><X size={18}/></button></header>
      <img className="ats-view-art" src={themeImage(themeArtworkPath(viewing))} alt=""/>
      <div className="ats-view-copy"><div><h2>{viewing.name}</h2><code>{viewing.code}</code></div><p>{viewing.description}</p><dl><dt>Chủ đề</dt><dd>{viewing.category}</dd><dt>Phong cách</dt><dd>{sceneLabels[viewing.scene]}</dd><dt>Bảng màu</dt><dd>{viewing.presetId}</dd><dt>Ngày tạo</dt><dd>{formatDate(viewing.createdAt)}</dd><dt>Trạng thái</dt><dd>{viewing.active?"Đang hoạt động":"Tạm ẩn"}</dd></dl><Button onClick={()=>openEdit(viewing)}><Pencil size={15}/> Chỉnh sửa giao diện</Button></div>
    </section></div>}
  </AdminWorkspace>;
}
