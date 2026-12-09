import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { reportService, type AdminUserSummary } from "@/services/reportService";
import { useAuthStore } from "@/stores/useAuthStore";

const AdminUsersPage = () => {
  const { user } = useAuthStore();
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [pendingAccount, setPendingAccount] = useState<AdminUserSummary | null>(null);
  const [suspensionReason, setSuspensionReason] = useState("");

  const loadUsers = useCallback(async (query = "") => {
    setLoading(true);
    try {
      setUsers(await reportService.searchAdminUsers(query));
    } catch (error) {
      console.error("Không tải được danh sách tài khoản", error);
      setUsers([]);
      toast.error("Không tải được danh sách tài khoản.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void loadUsers(search.trim());
  };

  const toggleSuspension = async () => {
    const account = pendingAccount;
    if (!account) return;
    if (account.role === "admin" || account._id === user?._id) return;
    const suspended = !account.isSuspended;
    const reason = suspensionReason.trim();
    if (!reason || reason.length > 1000) {
      toast.error("Lý do phải có từ 1 đến 1.000 ký tự.");
      return;
    }
    setBusyUserId(account._id);
    try {
      await reportService.setUserSuspension(account._id, suspended, reason.trim());
      setUsers((current) => current.map((item) => item._id === account._id ? { ...item, isSuspended: suspended } : item));
      toast.success(suspended ? "Đã khóa tài khoản và thu hồi các phiên." : "Đã mở khóa tài khoản.");
      setPendingAccount(null);
      setSuspensionReason("");
    } catch (error) {
      console.error("Không cập nhật được tài khoản", error);
      toast.error("Không cập nhật được tài khoản.");
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <main className="min-h-screen bg-background px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        <header className="border-b border-border pb-5">
          <div>
            <h1 className="text-2xl font-semibold">Quản lý tài khoản</h1>
            <p className="text-sm text-muted-foreground">Tìm theo username hoặc tên hiển thị; tối đa 50 tài khoản gần đây.</p>
          </div>
        </header>

        <nav aria-label="Điều hướng quản trị" className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" asChild><Link to="/admin">Tổng quan</Link></Button>
          <Button size="sm" variant="outline" asChild><Link to="/admin/reports">Báo cáo</Link></Button>
          <Button size="sm" aria-current="page" asChild><Link to="/admin/users">Tài khoản</Link></Button>
          <Button size="sm" variant="outline" asChild><Link to="/admin/audit-logs">Nhật ký kiểm duyệt</Link></Button>
          <Button size="sm" variant="ghost" asChild><Link to="/">Quay lại chat</Link></Button>
        </nav>

        <Card>
          <CardHeader>
            <CardTitle>Tìm tài khoản</CardTitle>
            <CardDescription>Không hiển thị email, thông tin xác thực hoặc dữ liệu riêng tư.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-2 sm:flex-row" onSubmit={submitSearch}>
              <Input value={search} maxLength={80} onChange={(event) => setSearch(event.target.value)} placeholder="Username hoặc tên hiển thị" aria-label="Tìm tài khoản" />
              <Button type="submit" disabled={loading}>{loading ? "Đang tải…" : "Tìm kiếm"}</Button>
            </form>
          </CardContent>
        </Card>

        {loading && <p role="status" className="text-sm text-muted-foreground">Đang tải tài khoản…</p>}
        {!loading && users.length === 0 && <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">Không tìm thấy tài khoản.</p>}
        <section aria-label="Danh sách tài khoản" className="grid gap-3">
          {users.map((account) => {
            const protectedAccount = account.role === "admin" || account._id === user?._id;
            return (
              <Card key={account._id} className="shadow-none">
                <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{account.displayName} <span className="text-sm text-muted-foreground">@{account.username}</span></p>
                    <p className="text-xs text-muted-foreground">{account.role === "admin" ? "Quản trị viên" : "Người dùng"} · Tạo {new Date(account.createdAt).toLocaleDateString()}</p>
                    <p className={`mt-2 inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium ${account.isSuspended ? "bg-destructive/10 text-destructive" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"}`}>
                      <span aria-hidden="true" className={`size-1.5 rounded-full ${account.isSuspended ? "bg-destructive" : "bg-emerald-600 dark:bg-emerald-400"}`} />
                      {account.isSuspended ? "Đã khóa" : "Đang hoạt động"}
                    </p>
                  </div>
                  <Button
                    className="shrink-0"
                    size="sm"
                    variant={account.isSuspended ? "outline" : "destructive"}
                    disabled={loading || busyUserId === account._id || protectedAccount}
                    onClick={() => { setPendingAccount(account); setSuspensionReason(""); }}
                    aria-label={`${account.isSuspended ? "Mở khóa" : "Khóa"} tài khoản ${account.username}`}
                  >
                    {busyUserId === account._id ? "Đang cập nhật…" : account.isSuspended ? "Mở khóa" : "Khóa tài khoản"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </section>
      </div>
      <Dialog open={Boolean(pendingAccount)} onOpenChange={(open) => { if (!open && !busyUserId) setPendingAccount(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{pendingAccount?.isSuspended ? "Mở khóa tài khoản" : "Khóa tài khoản"}</DialogTitle>
            <DialogDescription>
              {pendingAccount?.isSuspended ? "Nhập lý do mở khóa" : "Nhập lý do khóa"} @{pendingAccount?.username}. Lý do được lưu trong nhật ký quản trị.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void toggleSuspension(); }}>
            <Textarea autoFocus required minLength={1} maxLength={1000} value={suspensionReason} onChange={(event) => setSuspensionReason(event.target.value)} placeholder="Lý do (tối đa 1.000 ký tự)" />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={Boolean(busyUserId)} onClick={() => setPendingAccount(null)}>Hủy</Button>
              <Button type="submit" variant={pendingAccount?.isSuspended ? "default" : "destructive"} disabled={Boolean(busyUserId) || !suspensionReason.trim()}>
                {busyUserId ? "Đang cập nhật…" : pendingAccount?.isSuspended ? "Mở khóa" : "Khóa tài khoản"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
};

export default AdminUsersPage;
