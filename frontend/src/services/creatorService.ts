import api from "@/lib/axios";

export type Category = { id: string; name: string; kind: "sticker" | "frame" | "effect" | "story" };
export type Product = {
  id: string; code: string; name: string; imagePath: string; categoryId: string;
  categoryName: string; kind: Category["kind"]; assetValue: string; quantity: number; unit: string; price: string;
  description: string; active: boolean; createdAt: string; updatedAt: string;
};
export type ProductDraft = Pick<Product, "code" | "name" | "imagePath" | "assetValue" | "categoryId" | "quantity" | "unit" | "price" | "description" | "active">;
export type ProductPage = { items: Product[]; total: number; page: number; limit: number };
export type OwnedProduct = Pick<Product, "id" | "code" | "name" | "imagePath" | "assetValue" | "kind" | "categoryName" | "description"> & { purchasedAt: string; purchasePrice: string };
export type Page<T> = { items: T[]; total: number; page: number };
export type Filters = Record<string, string>;
export type FilterOptions = Record<"code" | "name" | "unit" | "description", string[]>;
export type FileFormat = "xlsx" | "json" | "xml";
export type ImportPreview = { total: number; errors: { row: number; message: string }[] };
const customer = "/creator";
const admin = "/admin/creator";
const fileBody = (file: File) => { const form = new FormData(); form.append("file", file); return form; };
export const creatorService = {
  products: async (filters: Filters, manage = false) => (await api.get<ProductPage>((manage ? admin : customer) + "/products", { params: filters })).data,
  product: async (id: string, manage = false) => (await api.get<Product>((manage ? admin : customer) + "/products/" + id)).data,
  categories: async () => (await api.get<Category[]>(admin + "/categories")).data,
  filterOptions: async () => (await api.get<FilterOptions>(admin + "/products/filter-options")).data,
  publicCategories: async () => (await api.get<Category[]>(customer + "/categories")).data,
  uploadImage: async (file: File) => (await api.post<{ imagePath: string }>(admin + "/products/image", fileBody(file))).data,
  save: async (draft: ProductDraft, id?: string) => id ? api.patch(admin + "/products/" + id, draft) : api.post(admin + "/products", draft),
  bulk: async (ids: string[], action: "archive" | "copy") => (await api.post<{ count: number }>(admin + "/products/bulk", { ids, action })).data,
  preview: async (file: File) => (await api.post<ImportPreview>(admin + "/products/import/preview", fileBody(file))).data,
  import: async (file: File) => (await api.post<{ count: number }>(admin + "/products/import", fileBody(file))).data,
  download: async (format: FileFormat, filters: Filters, template = false, all = false) => {
    const response = await api.get(admin + "/products/" + (template ? "template" : "export"), { params: { ...filters, format, scope: all ? "all" : "filtered" }, responseType: "blob" });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url; link.download = (template ? "product-template" : "products") + "." + format; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  library: async () => (await api.get<OwnedProduct[]>(customer + "/library")).data,
  purchase: async (id: string) => (await api.post<{ receiptId: string }>(customer + "/products/" + id + "/purchase")).data,
};
export const money = (value: string | number) => Number(value).toLocaleString("vi-VN") + " ₫";
export const creatorImage = (path: string) => path.startsWith("/creator-images/")
  ? new URL(path, new URL(import.meta.env.VITE_API_URL || "/api", window.location.origin)).href : path;
export const creatorError = (error: unknown) => {
  const e = error as { response?: { data?: { message?: string } }; message?: string };
  return e.response?.data?.message || e.message || "Có lỗi xảy ra";
};
