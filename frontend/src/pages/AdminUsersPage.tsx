import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Clipboard, Columns3, Download, Eye, FileSpreadsheet, Filter, Pencil, Plus, Search, ShieldCheck, ShieldPlus, Trash2, Upload, UserRoundCog, X } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { AdminDetailPanel } from "@/components/admin/AdminWorkspace";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { reportService, type AdminImportPreview, type AdminUserFilters, type AdminUserSummary } from "@/services/reportService";
import { useAuthStore } from "@/stores/useAuthStore";

type TextOperator = AdminUserFilters["usernameOp"];
type DateOperator = Exclude<AdminUserFilters["createdOp"], "">;
type UserFilterState = {
  userId: string;
  username: { operator: TextOperator; value: string };
  email: { operator: TextOperator; value: string };
  displayName: { operator: TextOperator; value: string };
  role: AdminUserFilters["role"];
  status: AdminUserFilters["status"];
  createdAt: { operator: DateOperator; value: string };
};
type ColumnKey = keyof UserFilterState;
type ColumnDefinition = { key: ColumnKey; title: string };
type AccountDraft = { username: string; email: string; displayName: string; password: string; acceptedTerms: boolean };

const initialFilters: UserFilterState = {
  userId: "", username: { operator: "contains", value: "" }, email: { operator: "contains", value: "" },
  displayName: { operator: "contains", value: "" }, role: "", status: "", createdAt: { operator: "on", value: "" },
};
const columns: ColumnDefinition[] = [
  { key: "userId", title: "Mã tài khoản" }, { key: "username", title: "Username" }, { key: "email", title: "Email" },
  { key: "displayName", title: "Tên hiển thị" }, { key: "role", title: "Vai trò" }, { key: "status", title: "Trạng thái" }, { key: "createdAt", title: "Ngày tạo" },
];
const defaultVisibleColumns = columns.map((column) => column.key);
const storageKey = "fabae-admin-users-visible-columns-v1";
const emptyDraft = (): AccountDraft => ({ username: "", email: "", displayName: "", password: "", acceptedTerms: false });
const textOperators: { value: TextOperator; label: string }[] = [
  { value: "contains", label: "Có chứa" }, { value: "equals", label: "Bằng chính xác" },
  { value: "startsWith", label: "Bắt đầu bằng" }, { value: "endsWith", label: "Kết thúc bằng" },
];
const dateOperators: { value: DateOperator; label: string }[] = [
  { value: "on", label: "Vào ngày" }, { value: "before", label: "Trước ngày" }, { value: "after", label: "Sau ngày" },
];

function ColumnFilter({ field, title, active, currentOperator, currentValue, onApply }: {
  field: ColumnKey; title: string; active: boolean; currentOperator: string; currentValue: string; onApply: (operator: string, value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [operator, setOperator] = useState(currentOperator);
  const [value, setValue] = useState(currentValue);
  useEffect(() => { if (open) { setOperator(currentOperator); setValue(currentValue); } }, [open, currentOperator, currentValue]);
  const textField = field === "username" || field === "email" || field === "displayName";
  const dateField = field === "createdAt";
  const choiceField = field === "role" || field === "status";
  const choices = field === "role"
    ? [{ value: "", label: "Tất cả vai trò" }, { value: "admin", label: "Quản trị viên" }, { value: "user", label: "Người dùng" }]
    : [{ value: "", label: "Tất cả trạng thái" }, { value: "active", label: "Đang hoạt động" }, { value: "suspended", label: "Đã khóa" }];
  const apply = (nextOperator = operator, nextValue = value) => { onApply(nextOperator, nextValue); setOpen(false); };
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger aria-label={`Lọc cột ${title}`} title={`Lọc ${title}`} className={`absolute right-0 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground opacity-0 transition hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100 ${active ? "bg-primary/10 text-primary opacity-100" : ""}`}><ChevronDown className="size-3.5" aria-hidden="true" /></PopoverTrigger>
    <PopoverContent align="start" className="w-72">
      <PopoverHeader><PopoverTitle>Lọc {title.toLocaleLowerCase("vi")}</PopoverTitle><PopoverDescription>Chọn điều kiện lọc riêng cho cột này.</PopoverDescription></PopoverHeader>
      {textField && <>
        <select aria-label="Kiểu lọc văn bản" value={operator} onChange={(event) => setOperator(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2.5 text-sm">{textOperators.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
        <Input autoFocus value={value} onChange={(event) => setValue(event.target.value)} maxLength={field === "username" ? 40 : field === "email" ? 254 : 120} placeholder={`Nhập ${title.toLocaleLowerCase("vi")}`} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); apply(); } }} />
      </>}
      {field === "userId" && <Input autoFocus type="number" min="1" step="1" value={value} onChange={(event) => setValue(event.target.value)} placeholder="Nhập mã tài khoản" onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); apply("equals"); } }} />}
      {choiceField && <select aria-label={`Chọn ${title.toLocaleLowerCase("vi")}`} value={value} onChange={(event) => setValue(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2.5 text-sm">{choices.map((choice) => <option key={choice.value || "all"} value={choice.value}>{choice.label}</option>)}</select>}
      {dateField && <><select aria-label="Kiểu lọc ngày" value={operator} onChange={(event) => setOperator(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2.5 text-sm">{dateOperators.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><Input autoFocus type="date" value={value} onChange={(event) => setValue(event.target.value)} /></>}
      <div className="flex justify-between gap-2 pt-1"><Button size="sm" variant="ghost" onClick={() => apply(field === "createdAt" ? "on" : "contains", "")}>Xóa lọc</Button><Button size="sm" onClick={() => apply(choiceField ? "equals" : operator)}>Áp dụng</Button></div>
    </PopoverContent>
  </Popover>;
}

function AccountFilterInput({ field, value, onApply }: { field: ColumnKey; value: string; onApply: (value: string) => void }) {
  const [draft,setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  if (field === "role" || field === "status") return <select aria-label={"Lọc " + field} className="aw-column-input" value={value} onChange={(e) => onApply(e.target.value)}>
    <option value="">Tất cả</option>{(field === "role" ? [["admin","Quản trị viên"],["user","Người dùng"]] : [["active","Hoạt động"],["suspended","Đã khóa"]]).map(([v,label]) => <option key={v} value={v}>{label}</option>)}
  </select>;
  return <input className="aw-column-input" aria-label={"Lọc " + field} type={field === "createdAt" ? "date" : "text"}
    placeholder="Lọc…" value={draft} onChange={(e) => setDraft(e.target.value)}
    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onApply(draft); } }}
    onBlur={() => { if (draft !== value) onApply(draft); }} />;
}

const AdminUsersPage = () => {
  const { user } = useAuthStore();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<UserFilterState>(initialFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [pendingAccount, setPendingAccount] = useState<AdminUserSummary | null>(null);
  const [suspensionReason, setSuspensionReason] = useState("");
  const [selectedAccounts, setSelectedAccounts] = useState<AdminUserSummary[]>([]);
  const selectedIds = selectedAccounts.map((account) => account._id);
  const [visibleColumns, setVisibleColumns] = useState<ColumnKey[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) return defaultVisibleColumns;
      const parsed: unknown = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.filter((key): key is ColumnKey => defaultVisibleColumns.includes(key as ColumnKey)) : defaultVisibleColumns;
    } catch { return defaultVisibleColumns; }
  });
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AdminUserSummary | null>(null);
  const [accountDraft, setAccountDraft] = useState<AccountDraft>(emptyDraft());
  const [savingAccount, setSavingAccount] = useState(false);
  const [detailsAccount, setDetailsAccount] = useState<AdminUserSummary | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [deleteTargets, setDeleteTargets] = useState<AdminUserSummary[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<AdminImportPreview | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const requestFilters = useMemo<AdminUserFilters>(() => ({
    q: search, userId: filters.userId.trim(), username: filters.username.value.trim(), usernameOp: filters.username.operator,
    email: filters.email.value.trim(), emailOp: filters.email.operator,
    displayName: filters.displayName.value.trim(), displayNameOp: filters.displayName.operator,
    role: filters.role, status: filters.status, createdOp: filters.createdAt.operator, createdDate: filters.createdAt.value, page, pageSize,
  }), [search, filters, page, pageSize]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const result = await reportService.searchAdminUsers(requestFilters);
      setUsers(result.users);
      setPagination(result.pagination);
      setSelectedAccounts((current) => {
        const refreshed = new Map(result.users.map((account) => [account._id, account]));
        return current.map((account) => refreshed.get(account._id) ?? account);
      });
    } catch (error) {
      console.error("Không tải được danh sách tài khoản", error);
      setUsers([]);
      toast.error("Không tải được danh sách tài khoản.");
    } finally { setLoading(false); }
  }, [requestFilters]);
  useEffect(() => { void loadUsers(); }, [loadUsers]);
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(visibleColumns)); } catch { /* Storage may be unavailable in a private browser context. */ } }, [visibleColumns]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setSearch(searchInput.trim()); setPage(1); };
  const applyFilter = (field: ColumnKey, operator: string, value: string) => {
    setFilters((current) => {
      if (field === "userId") return { ...current, userId: value };
      if (field === "username" || field === "email" || field === "displayName") return { ...current, [field]: { operator: operator as TextOperator, value } };
      if (field === "role") return { ...current, role: value as AdminUserFilters["role"] };
      if (field === "status") return { ...current, status: value as AdminUserFilters["status"] };
      return { ...current, createdAt: { operator: operator as DateOperator, value } };
    });
    setPage(1);
  };
  const clearFilters = () => { setFilters(initialFilters); setSearchInput(""); setSearch(""); setPage(1); };
  const activeFilterCount = Number(Boolean(search)) + Number(Boolean(filters.userId)) + Number(Boolean(filters.username.value)) + Number(Boolean(filters.email.value)) + Number(Boolean(filters.displayName.value)) + Number(Boolean(filters.role)) + Number(Boolean(filters.status)) + Number(Boolean(filters.createdAt.value));
  const protectedAccount = (account: AdminUserSummary) => account.role === "admin" || account._id === user?._id;
  const selectableIds = users.map((account) => account._id);
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedIds.includes(id));
  const toggleSelection = (account: AdminUserSummary) => setSelectedAccounts((current) => current.some((item) => item._id === account._id) ? current.filter((item) => item._id !== account._id) : [...current, account]);
  const togglePageSelection = () => setSelectedAccounts((current) => allSelected ? current.filter((account) => !selectableIds.includes(account._id)) : [...current.filter((account) => !selectableIds.includes(account._id)), ...users]);

  const copyAccounts = async (accounts: AdminUserSummary[]) => {
    if (!accounts.length) { toast.error("Chọn ít nhất một tài khoản để sao chép."); return; }
    const headings = ["Mã tài khoản", "Username", "Tên hiển thị", "Email", "Vai trò", "Trạng thái", "Ngày tạo"];
    const lines = accounts.map((account) => [account._id, account.username, account.displayName, account.email, account.role, account.isSuspended ? "Đã khóa" : "Đang hoạt động", new Date(account.createdAt).toLocaleString("vi-VN")].join("\t"));
    try {
      await navigator.clipboard.writeText([headings.join("\t"), ...lines].join("\n"));
      toast.success(`Đã chép ${accounts.length} tài khoản vào clipboard.`);
    } catch {
      toast.error("Trình duyệt chưa cho phép ghi clipboard. Hãy mở trang qua localhost hoặc HTTPS.");
    }
  };

  const openCreate = () => { setEditingAccount(null); setAccountDraft(emptyDraft()); setAccountDialogOpen(true); };
  const openEdit = (account: AdminUserSummary) => {
    if (protectedAccount(account)) { toast.error("Không thể sửa tài khoản admin được cấu hình từ máy chủ."); return; }
    setEditingAccount(account);
    setAccountDraft({ username: account.username, email: account.email, displayName: account.displayName, password: "", acceptedTerms: false });
    setAccountDialogOpen(true);
  };
  const saveAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingAccount(true);
    try {
      const payload = { username: accountDraft.username, email: accountDraft.email, displayName: accountDraft.displayName, ...(accountDraft.password ? { password: accountDraft.password } : {}), ...(!editingAccount ? { acceptedTerms: accountDraft.acceptedTerms } : {}) };
      if (editingAccount) await reportService.updateAdminUser(editingAccount._id, payload);
      else await reportService.createAdminUser(payload);
      toast.success(editingAccount ? "Đã cập nhật tài khoản." : "Đã tạo tài khoản mới.");
      setAccountDialogOpen(false); setAccountDraft(emptyDraft()); setEditingAccount(null);
      await loadUsers();
    } catch (error) {
      console.error("Không lưu được tài khoản", error);
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || "Không lưu được tài khoản.");
    } finally { setSavingAccount(false); }
  };

  const openDetails = async (account: AdminUserSummary) => {
    setDetailsAccount(account); setDetailsLoading(true);
    try { setDetailsAccount(await reportService.getAdminUser(account._id)); }
    catch { toast.error("Không tải được chi tiết tài khoản."); }
    finally { setDetailsLoading(false); }
  };

  const beginDelete = (accounts: AdminUserSummary[]) => {
    const eligible = accounts.filter((account) => !protectedAccount(account));
    if (!eligible.length) { toast.error("Không thể xóa tài khoản admin hoặc chính tài khoản đang đăng nhập."); return; }
    if (eligible.length > 100) { toast.error("Mỗi lượt chỉ xóa tối đa 100 tài khoản."); return; }
    setDeleteTargets(eligible);
  };
  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await reportService.deleteAdminUsers(deleteTargets.map((account) => account._id));
      const ids = deleteTargets.map((account) => account._id);
      setSelectedAccounts((current) => current.filter((account) => !ids.includes(account._id)));
      setDeleteTargets([]);
      toast.success(`Đã xóa ${ids.length} tài khoản.`);
      await loadUsers();
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || "Không xóa được tài khoản.");
    } finally { setDeleting(false); }
  };
  const toggleAdminRole = async (account: AdminUserSummary) => {
    if (account._id === user?._id && account.role === "admin") { toast.error("Bạn không thể tự gỡ quyền admin của mình."); return; }
    try {
      await reportService.setAdminUserRole(account._id, account.role === "admin" ? "user" : "admin");
      toast.success(account.role === "admin" ? `Đã gỡ quyền admin của @${account.username}.` : `Đã cấp quyền admin cho @${account.username}.`);
      await loadUsers();
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || "Không thể thay đổi quyền tài khoản.");
    }
  };

  const toggleSuspension = async () => {
    const account = pendingAccount;
    if (!account || protectedAccount(account)) return;
    const suspended = !account.isSuspended;
    const reason = suspensionReason.trim();
    if (!reason || reason.length > 1000) { toast.error("Lý do phải có từ 1 đến 1.000 ký tự."); return; }
    setBusyUserId(account._id);
    try {
      await reportService.setUserSuspension(account._id, suspended, reason);
      toast.success(suspended ? "Đã khóa tài khoản và thu hồi các phiên." : "Đã mở khóa tài khoản.");
      setPendingAccount(null); setSuspensionReason("");
      await loadUsers();
    } catch (error) { console.error("Không cập nhật được tài khoản", error); toast.error("Không cập nhật được tài khoản."); }
    finally { setBusyUserId(null); }
  };

  const exportAccounts = async (format: "xlsx" | "json" | "xml") => {
    try {
      const blob = await reportService.exportAdminUsers({ ...requestFilters, page: 1 }, format);
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a"); link.href = href; link.download = `fabae-accounts.${format}`; link.click(); URL.revokeObjectURL(href);
      toast.success("Đã tải danh sách theo bộ lọc hiện tại.");
    } catch (error) { console.error("Không xuất được danh sách tài khoản", error); toast.error("Không xuất được danh sách tài khoản."); }
  };

  const inspectImportFile = async (file: File) => {
    setImportFile(file); setImportBusy(true); setImportPreview(null);
    try {
      const preview = await reportService.previewAdminUserImport(file);
      setImportPreview(preview);
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || "Không đọc được file nhập."); setImportFile(null);
    } finally { setImportBusy(false); }
  };
  const downloadImportTemplate = async () => {
    try {
      const blob = await reportService.downloadAdminUserImportTemplate();
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a"); link.href = href; link.download = "fabae-account-import-template.xlsx"; link.click(); URL.revokeObjectURL(href);
      toast.success("Đã tải mẫu Excel nhập tài khoản.");
    } catch { toast.error("Không tải được mẫu nhập tài khoản."); }
  };
  const confirmImport = async () => {
    if (!importFile || !importPreview || importPreview.invalidCount > 0) return;
    setImportBusy(true);
    try {
      const result = await reportService.importAdminUsers(importFile);
      toast.success(result.data.message || "Đã nhập tài khoản.");
      setImportFile(null); setImportPreview(null); setPage(1); await loadUsers();
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || "Không nhập được tài khoản.");
    } finally { setImportBusy(false); }
  };

  const handleShortcuts = (event: globalThis.KeyboardEvent) => {
    if (accountDialogOpen || detailsAccount || deleteTargets.length || pendingAccount || importFile) return;
    if (event.ctrlKey && event.key.toLowerCase() === "k") { event.preventDefault(); searchInputRef.current?.focus(); return; }
    if (!event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable) return;
    const key = event.key.toLowerCase();
    if (key === "n") { event.preventDefault(); openCreate(); }
    if (key === "f") { event.preventDefault(); searchInputRef.current?.focus(); }
    if (key === "v" && selectedAccounts.length === 1) { event.preventDefault(); void openDetails(selectedAccounts[0]); }
    if ((key === "e" || key === "s") && selectedAccounts.length === 1) { event.preventDefault(); openEdit(selectedAccounts[0]); }
    if (key === "d" && selectedAccounts.length) { event.preventDefault(); beginDelete(selectedAccounts); }
    if (key === "c" && selectedAccounts.length) { event.preventDefault(); void copyAccounts(selectedAccounts); }
    if (key === "i") { event.preventDefault(); fileInputRef.current?.click(); }
  };
  useEffect(() => {
    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  });

  const getHeader = (field: ColumnKey, title: string) => {
    let operator = "equals"; let value = "";
    if (field === "userId") value = filters.userId;
    else if (field === "username" || field === "email" || field === "displayName") { operator = filters[field].operator; value = filters[field].value; }
    else if (field === "role") value = filters.role;
    else if (field === "status") value = filters.status;
    else { operator = filters.createdAt.operator; value = filters.createdAt.value; }
    return <th key={field} scope="col" className="group whitespace-nowrap px-3 py-3 text-left"><div className="relative flex items-center gap-1 pr-6"><span>{title}</span><ColumnFilter field={field} title={title} active={Boolean(value)} currentOperator={operator} currentValue={value} onApply={(nextOperator, nextValue) => applyFilter(field, nextOperator, nextValue)} />{value && <span className="absolute right-1 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-primary" aria-label="Đang lọc" />}</div></th>;
  };

  return <div className="aw-account-page outline-none">
    <AdminLayout
      active="users"
      title="Quản lý tài khoản"
      subtitle="Quản lý danh sách tài khoản trong hệ thống."
      maxWidthClass="max-w-7xl"
    >
      <Card className="overflow-hidden rounded-2xl border-border bg-card shadow-soft">
        <CardHeader className="aw-account-card-header gap-4 border-b border-border sm:flex-row sm:items-center sm:justify-between">
          <div><CardTitle>Danh sách tài khoản</CardTitle><CardDescription>Rê chuột lên tên cột để hiện nút tam giác lọc riêng cho từng trường.</CardDescription></div>
          <div className="flex flex-wrap items-center gap-2"><div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"><Filter className="size-3.5" />{activeFilterCount ? `${activeFilterCount} bộ lọc` : "Chưa lọc"}</div>{activeFilterCount > 0 && <Button size="sm" variant="ghost" onClick={clearFilters}><X className="size-3.5" />Xóa lọc</Button>}</div>
        </CardHeader>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <form onSubmit={submitSearch} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input ref={searchInputRef} value={searchInput} onChange={(event) => setSearchInput(event.target.value)} maxLength={80} className="rounded-xl bg-background/80 pl-9" placeholder="Tìm nhanh username, email hoặc tên hiển thị…" aria-label="Tìm nhanh tài khoản" /></div><Button type="submit" disabled={loading} className="rounded-xl bg-gradient-chat text-white shadow-bubble hover:opacity-95"><Search className="size-4" />Tìm kiếm</Button>
          </form>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/25 p-2.5">
            <Button size="sm" className="rounded-xl bg-gradient-chat text-white shadow-xs hover:opacity-95" onClick={openCreate}><Plus className="size-4" />Thêm tài khoản <span className="hidden text-xs opacity-75 xl:inline">Alt+N</span></Button>
            <Popover open={columnsOpen} onOpenChange={setColumnsOpen}><PopoverTrigger render={<Button size="sm" variant="outline" />}><Columns3 className="size-4" />Cột hiển thị</PopoverTrigger><PopoverContent align="start" className="w-60"><PopoverHeader><PopoverTitle>Cấu hình cột</PopoverTitle><PopoverDescription>Tùy chọn được lưu trên trình duyệt này.</PopoverDescription></PopoverHeader><div className="space-y-2">{columns.map((column) => <label key={column.key} className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={visibleColumns.includes(column.key)} disabled={visibleColumns.length === 1 && visibleColumns.includes(column.key)} onChange={(event) => setVisibleColumns((current) => event.target.checked ? [...current, column.key] : current.filter((key) => key !== column.key))} className="accent-primary" />{column.title}</label>)}</div><Button size="sm" variant="ghost" className="mt-2 w-full" onClick={() => setVisibleColumns(defaultVisibleColumns)}>Đặt lại mặc định</Button></PopoverContent></Popover>
            <label className="relative"><span className="sr-only">Chọn file nhập tài khoản</span><input ref={fileInputRef} type="file" accept=".xlsx,.json,.xml" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) void inspectImportFile(file); event.currentTarget.value = ""; }} /><Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}><Upload className="size-4" />Nhập dữ liệu</Button></label>
            <Button size="sm" variant="ghost" onClick={() => void downloadImportTemplate()} title="Tải file Excel mẫu với đúng các cột cần nhập">Tải mẫu nhập</Button>
            <div className="flex items-center gap-1"><Download className="ml-1 size-4 text-muted-foreground" /><span className="sr-only">Xuất dữ liệu</span><Button size="sm" variant="outline" onClick={() => void exportAccounts("xlsx")} title="Xuất Excel .xlsx"><FileSpreadsheet className="size-4" />Excel</Button><Button size="sm" variant="outline" onClick={() => void exportAccounts("json")}>JSON</Button><Button size="sm" variant="outline" onClick={() => void exportAccounts("xml")}>XML</Button></div>
            {selectedIds.length > 0 && <><span className="mx-1 h-6 border-l border-border" /><span className="px-1 text-xs text-muted-foreground">Đã chọn {selectedIds.length} (có thể từ nhiều trang)</span><Button size="sm" variant="outline" onClick={() => void copyAccounts(selectedAccounts)}><Clipboard className="size-4" />Sao chép</Button><Button size="sm" variant="destructive" onClick={() => beginDelete(selectedAccounts)}><Trash2 className="size-4" />Xóa đã chọn</Button><Button size="icon-sm" variant="ghost" aria-label="Bỏ chọn" onClick={() => setSelectedAccounts([])}><X className="size-4" /></Button></>}
          </div>
          <p className="text-xs text-muted-foreground">Phím tắt: Alt+N thêm · Ctrl+K tìm · Alt+V xem · Alt+E sửa · Alt+D xóa · Alt+C sao chép · Alt+I nhập.</p>

          <div className={detailsAccount ? "aw-data-grid" : ""}><div className="aw-table-area">
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
              <thead className="bg-muted/55 text-xs font-semibold text-muted-foreground"><tr><th className="w-10 px-3 py-3"><input type="checkbox" aria-label="Chọn tất cả tài khoản trên trang" checked={allSelected} onChange={togglePageSelection} className="accent-primary" /></th>{columns.filter((column) => visibleColumns.includes(column.key)).map((column) => getHeader(column.key, column.title))}<th scope="col" className="px-3 py-3 text-right">Thao tác</th></tr>
                <tr className="aw-filter-row"><th />{columns.filter((column) => visibleColumns.includes(column.key)).map(({ key }) => {
                  const value = key === "userId" ? filters.userId : key === "role" ? filters.role : key === "status" ? filters.status :
                    key === "createdAt" ? filters.createdAt.value : filters[key].value;
                  return <th key={key} className="px-2 py-1.5"><AccountFilterInput field={key} value={value}
                    onApply={(v) => applyFilter(key, key === "createdAt" ? "on" : "contains", v)} /></th>;
                })}<th /></tr>
              </thead>
              <tbody className="divide-y divide-border">
                  {loading && <tr><td colSpan={visibleColumns.length + 2} className="px-4 py-14 text-center text-muted-foreground"><span className="mr-2 inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent align-[-3px]" />Đang tải tài khoản…</td></tr>}
                {!loading && users.length === 0 && <tr><td colSpan={visibleColumns.length + 2} className="px-4 py-14 text-center"><UserRoundCog className="mx-auto mb-3 size-8 text-muted-foreground/60" /><p className="font-medium">Không tìm thấy tài khoản</p><p className="mt-1 text-xs text-muted-foreground">Thử đổi điều kiện lọc hoặc từ khóa.</p></td></tr>}
                {!loading && users.map((account) => {
                  const protectedRow = protectedAccount(account);
                  const cells: Record<ColumnKey, React.ReactNode> = {
                    userId: <span className="rounded-md bg-muted px-2 py-1 font-mono text-xs">#{account._id}</span>,
                    username: <span className="font-medium">@{account.username}</span>, email: <span className="text-muted-foreground">{account.email}</span>, displayName: account.displayName,
                    role: <span className="rounded-full border border-border px-2.5 py-1 text-xs">{account.role === "admin" ? "Quản trị viên" : "Người dùng"}</span>,
                    status: <span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium ${account.isSuspended ? "bg-destructive/10 text-destructive" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"}`}><span className={`size-1.5 rounded-full ${account.isSuspended ? "bg-destructive" : "bg-emerald-600 dark:bg-emerald-400"}`} />{account.isSuspended ? "Đã khóa" : "Đang hoạt động"}</span>,
                    createdAt: <span className="whitespace-nowrap text-muted-foreground">{new Date(account.createdAt).toLocaleDateString("vi-VN")}</span>,
                  };
                  return <tr key={account._id} className="transition-colors hover:bg-muted/35"><td className="px-3 py-3"><input type="checkbox" aria-label={`Chọn tài khoản ${account.username}`} checked={selectedIds.includes(account._id)} onChange={() => toggleSelection(account)} className="accent-primary" /></td>{columns.filter((column) => visibleColumns.includes(column.key)).map((column) => <td key={column.key} className="max-w-64 truncate px-3 py-3">{cells[column.key]}</td>)}<td className="px-3 py-3"><div className="flex justify-end gap-1"><Button size="icon-sm" variant="ghost" aria-label={`Xem ${account.username}`} title="Xem chi tiết" onClick={() => void openDetails(account)}><Eye className="size-4" /></Button><Button size="icon-sm" variant="ghost" aria-label={`${account.role === "admin" ? "Gỡ quyền admin" : "Cấp quyền admin"} ${account.username}`} title={account.role === "admin" ? "Gỡ quyền admin" : "Cấp quyền admin"} disabled={account._id === user?._id} onClick={() => void toggleAdminRole(account)}><ShieldPlus className="size-4" /></Button><Button size="icon-sm" variant="ghost" aria-label={`Sửa ${account.username}`} title={protectedRow ? "Không thể sửa tài khoản admin" : "Chỉnh sửa"} disabled={protectedRow} onClick={() => openEdit(account)}><Pencil className="size-4" /></Button><Button size="icon-sm" variant="ghost" aria-label={`Sao chép ${account.username}`} title="Chép thông tin vào clipboard" onClick={() => void copyAccounts([account])}><Clipboard className="size-4" /></Button><Button size="icon-sm" variant="ghost" aria-label={`Xóa ${account.username}`} title={protectedRow ? "Không thể xóa tài khoản admin" : "Xóa tài khoản"} disabled={protectedRow} onClick={() => beginDelete([account])}><Trash2 className="size-4" /></Button><Button size="icon-sm" variant="ghost" aria-label={`${account.isSuspended ? "Mở khóa" : "Khóa"} ${account.username}`} title={protectedRow ? "Tài khoản admin được bảo vệ" : account.isSuspended ? "Mở khóa" : "Khóa"} disabled={protectedRow || busyUserId === account._id} onClick={() => { setPendingAccount(account); setSuspensionReason(""); }}><ShieldCheck className={`size-4 ${account.isSuspended ? "text-emerald-600" : ""}`} /></Button></div></td></tr>;
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2"><span>Hiển thị</span><select aria-label="Số tài khoản mỗi trang" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }} className="h-8 rounded-md border border-input bg-background px-2"><option value={10}>10</option><option value={15}>15</option></select><span>mỗi trang · {pagination.total.toLocaleString("vi-VN")} kết quả</span></div>
            <div className="flex items-center justify-between gap-3"><span>Trang {pagination.page} / {pagination.totalPages}</span><div className="flex gap-1"><Button size="icon-sm" variant="outline" disabled={loading || page <= 1} aria-label="Trang trước" onClick={() => setPage((current) => current - 1)}><ChevronLeft className="size-4" /></Button><Button size="icon-sm" variant="outline" disabled={loading || page >= pagination.totalPages} aria-label="Trang sau" onClick={() => setPage((current) => current + 1)}><ChevronRight className="size-4" /></Button></div></div>
          </div>
          </div>
          {detailsAccount && <AdminDetailPanel title="Chi tiết tài khoản" onClose={() => setDetailsAccount(null)}>
            <div className="aw-detail-avatar">{detailsAccount.displayName.slice(0,1).toUpperCase()}</div>
            <strong>{detailsAccount.displayName}</strong>
            <span className="creator-badge">{detailsAccount.isSuspended ? "Đã khóa" : "Đang hoạt động"}</span>
            <dl><dt>Username</dt><dd>@{detailsAccount.username}</dd><dt>Email</dt><dd>{detailsAccount.email}</dd>
              <dt>Vai trò</dt><dd>{detailsAccount.role === "admin" ? "Quản trị viên" : "Người dùng"}</dd>
              <dt>Ngày tạo</dt><dd>{new Date(detailsAccount.createdAt).toLocaleDateString("vi-VN")}</dd></dl>
            {detailsLoading && <p className="text-xs">Đang tải chi tiết…</p>}
            <div className="aw-detail-actions"><Button size="sm" variant="outline" onClick={() => void copyAccounts([detailsAccount])}><Clipboard /> Sao chép</Button>
              <Button size="sm" disabled={protectedAccount(detailsAccount)} onClick={() => openEdit(detailsAccount)}><Pencil /> Sửa</Button></div>
          </AdminDetailPanel>}
          </div>        </CardContent>
      </Card>
    </AdminLayout>

    <Dialog open={accountDialogOpen} onOpenChange={(open) => { if (!savingAccount) setAccountDialogOpen(open); }}>
      <DialogContent className="sm:max-w-xl"><DialogHeader><DialogTitle>{editingAccount ? "Cập nhật tài khoản" : "Thêm tài khoản"}</DialogTitle><DialogDescription>{editingAccount ? "Vai trò admin do máy chủ cấu hình; đổi mật khẩu sẽ thu hồi các phiên đang đăng nhập." : "Tài khoản mới luôn có vai trò người dùng. Mật khẩu được mã hóa trước khi lưu."}</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={(event) => void saveAccount(event)}>
          <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-1.5 text-sm"><span>Username</span><Input required minLength={3} maxLength={40} pattern="[a-zA-Z0-9_.]+" autoComplete="off" value={accountDraft.username} onChange={(event) => setAccountDraft((current) => ({ ...current, username: event.target.value }))} placeholder="ten_dang_nhap" /></label><label className="space-y-1.5 text-sm"><span>Email</span><Input required type="email" maxLength={254} value={accountDraft.email} onChange={(event) => setAccountDraft((current) => ({ ...current, email: event.target.value }))} placeholder="email@example.com" /></label></div>
          <label className="block space-y-1.5 text-sm"><span>Tên hiển thị</span><Input required maxLength={120} value={accountDraft.displayName} onChange={(event) => setAccountDraft((current) => ({ ...current, displayName: event.target.value }))} placeholder="Tên người dùng" /></label>
          <label className="block space-y-1.5 text-sm"><span>{editingAccount ? "Mật khẩu mới (để trống nếu không đổi)" : "Mật khẩu"}</span><Input required={!editingAccount} type="password" minLength={6} maxLength={72} autoComplete="new-password" value={accountDraft.password} onChange={(event) => setAccountDraft((current) => ({ ...current, password: event.target.value }))} placeholder={editingAccount ? "••••••••" : "Ít nhất 6 ký tự"} /></label>
          {!editingAccount && <label className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3 text-sm"><input required type="checkbox" checked={accountDraft.acceptedTerms} onChange={(event) => setAccountDraft((current) => ({ ...current, acceptedTerms: event.target.checked }))} className="mt-0.5 accent-primary" /><span>Người dùng đã đồng ý Điều khoản dịch vụ và Chính sách bảo mật.</span></label>}
          <DialogFooter><Button type="button" variant="outline" disabled={savingAccount} onClick={() => setAccountDialogOpen(false)}>Hủy</Button><Button type="submit" disabled={savingAccount}>{savingAccount ? "Đang lưu…" : editingAccount ? "Lưu thay đổi" : "Tạo tài khoản"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog open={deleteTargets.length > 0} onOpenChange={(open) => { if (!open && !deleting) setDeleteTargets([]); }}><DialogContent><DialogHeader><DialogTitle>Xác nhận xóa tài khoản</DialogTitle><DialogDescription>Xóa {deleteTargets.length} tài khoản khỏi hệ thống. Dữ liệu phụ thuộc như phiên đăng nhập, hội thoại và nội dung của các tài khoản này có thể bị xóa theo.</DialogDescription></DialogHeader><div className="max-h-36 overflow-auto rounded-lg border border-border p-3 text-sm">{deleteTargets.map((account) => <p key={account._id}>@{account.username} · {account.email}</p>)}</div><DialogFooter><Button variant="outline" disabled={deleting} onClick={() => setDeleteTargets([])}>Hủy</Button><Button variant="destructive" disabled={deleting} onClick={() => void confirmDelete()}>{deleting ? "Đang xóa…" : `Xóa ${deleteTargets.length} tài khoản`}</Button></DialogFooter></DialogContent></Dialog>

    <Dialog open={Boolean(pendingAccount)} onOpenChange={(open) => { if (!open && !busyUserId) setPendingAccount(null); }}><DialogContent><DialogHeader><DialogTitle>{pendingAccount?.isSuspended ? "Mở khóa tài khoản" : "Khóa tài khoản"}</DialogTitle><DialogDescription>{pendingAccount?.isSuspended ? "Nhập lý do mở khóa" : "Nhập lý do khóa"} @{pendingAccount?.username}. Lý do được lưu trong nhật ký quản trị.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void toggleSuspension(); }}><Textarea autoFocus required minLength={1} maxLength={1000} value={suspensionReason} onChange={(event) => setSuspensionReason(event.target.value)} placeholder="Lý do (tối đa 1.000 ký tự)" /><DialogFooter><Button type="button" variant="outline" disabled={Boolean(busyUserId)} onClick={() => setPendingAccount(null)}>Hủy</Button><Button type="submit" variant={pendingAccount?.isSuspended ? "default" : "destructive"} disabled={Boolean(busyUserId) || !suspensionReason.trim()}>{busyUserId ? "Đang cập nhật…" : pendingAccount?.isSuspended ? "Mở khóa" : "Khóa tài khoản"}</Button></DialogFooter></form></DialogContent></Dialog>

    <Dialog open={Boolean(importFile)} onOpenChange={(open) => { if (!open && !importBusy) { setImportFile(null); setImportPreview(null); } }}><DialogContent className="sm:max-w-2xl"><DialogHeader><DialogTitle>Xem trước nhập tài khoản</DialogTitle><DialogDescription>{importFile?.name} · Chấp nhận Excel (.xlsx), JSON hoặc XML; tối đa 500 dòng và 8 MB. File nhập cần có username, email, displayName, password và acceptedTerms=true.</DialogDescription></DialogHeader>{importBusy && <p className="py-8 text-center text-sm text-muted-foreground">Đang kiểm tra dữ liệu…</p>}{importPreview && <><div className="flex gap-3 text-sm"><span className="rounded-md bg-muted px-3 py-2">Tổng: {importPreview.total}</span><span className="rounded-md bg-emerald-500/10 px-3 py-2 text-emerald-700">Hợp lệ: {importPreview.validCount}</span><span className="rounded-md bg-destructive/10 px-3 py-2 text-destructive">Lỗi: {importPreview.invalidCount}</span></div><div className="max-h-64 overflow-auto rounded-lg border border-border"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-muted"><tr><th className="p-2">Dòng</th><th className="p-2">Username</th><th className="p-2">Kết quả</th></tr></thead><tbody>{importPreview.rows.map((row) => <tr key={row.row} className="border-t border-border"><td className="p-2">{row.row}</td><td className="p-2">{row.username}</td><td className="p-2">{row.errors.length ? <span className="text-destructive">{row.errors.join("; ")}</span> : <span className="text-emerald-700">Sẵn sàng</span>}</td></tr>)}</tbody></table></div></>}<p className="text-xs text-muted-foreground">File xuất không chứa mật khẩu; khi nhập, bạn cần cung cấp mật khẩu mới cho từng tài khoản. Vai trò admin không thể nhập từ file.</p><DialogFooter><Button variant="outline" disabled={importBusy} onClick={() => { setImportFile(null); setImportPreview(null); }}>Hủy</Button><Button disabled={importBusy || !importPreview || importPreview.validCount === 0 || importPreview.invalidCount > 0} onClick={() => void confirmImport()}>{importBusy ? "Đang nhập…" : `Xác nhận nhập ${importPreview?.validCount ?? 0} tài khoản`}</Button></DialogFooter></DialogContent></Dialog>
  </div>;
};

export default AdminUsersPage;
