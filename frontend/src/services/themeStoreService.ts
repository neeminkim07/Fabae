import api from "@/lib/axios";
export type ThemeScene = "fashion" | "tech" | "nature" | "beauty" | "sport" | "sakura" | "tet" | "christmas" | "summer" | "halloween" | "valentine" | "racing" | "cyber" | "forest" | "gothic" | "winter";
export type ThemePreset = "rainbow" | "ocean" | "sunset" | "mint" | "berry" | "sunny" | "lavender" | "coral" | "forest" | "slate";
export type StoreTheme = { id:string; code:string; name:string; category:string; description:string; story:string; generationPrompt:string; presetId:ThemePreset; scene:ThemeScene; artworkUrl:string; featured:boolean; active:boolean; sortOrder:number; createdAt?:string };
export type ThemeDraft = Omit<StoreTheme,"id">;
const admin="/admin/themes";
export const themeStoreService={
  list:async()=> (await api.get<StoreTheme[]>("/themes")).data,
  getActive:async()=> (await api.get<StoreTheme|null>("/themes/active")).data,
  setActive:async(themeId:string)=> (await api.put<StoreTheme>("/themes/active",{themeId})).data,
  manage:async()=> (await api.get<StoreTheme[]>(admin)).data,
  create:async(draft:ThemeDraft)=>(await api.post<StoreTheme>(admin,draft)).data,
  update:async(id:string,draft:Partial<ThemeDraft>)=>(await api.patch<StoreTheme>(admin+"/"+id,draft)).data,
  archive:async(id:string)=>api.delete(admin+"/"+id),
  generateArtwork:async(prompt:string)=>(await api.post<{artworkUrl:string}>(admin+"/generate-artwork",{prompt})).data,
  upload:async(file:File)=>{const form=new FormData();form.append("file",file);return (await api.post<{artworkUrl:string}>(admin+"/image",form)).data;},
};
export const themeError=(error:unknown)=>{const e=error as {response?:{data?:{message?:string}};message?:string};return e.response?.data?.message||e.message||"Có lỗi xảy ra.";};
export const themeImage=(path:string)=>path.startsWith("/theme-images/")?new URL(path,new URL(import.meta.env.VITE_API_URL||"/api",window.location.origin)).href:path;
export const themeArtworkPath=(theme:Pick<StoreTheme,"scene"|"artworkUrl">)=>theme.artworkUrl||`/theme-artworks/${theme.scene}.svg`;
