import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Laptop, LoaderCircle, LogOut, RefreshCw, Shield, ShieldAlert, ShieldBan } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import api from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { blockService, type BlockedUser } from "@/services/blockService";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { privacyService, type PrivacySettings as PrivacySettingsState } from "@/services/privacyService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { useChatStore } from "@/stores/useChatStore";

type Session = {
  id: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  current: boolean;
};

type PendingPrivacyAction =
  | { type: "unblock"; user: BlockedUser }
  | { type: "revoke-session"; session: Session };

const formatDate = (value: string) => new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
}).format(new Date(value));

const PrivacySettings = () => {
  const getFriends = useFriendStore((state) => state.getFriends);
  const fetchConversations = useChatStore((state) => state.fetchConversations);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [loadingBlocked, setLoadingBlocked] = useState(true);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const [pendingPrivacyAction, setPendingPrivacyAction] = useState<PendingPrivacyAction | null>(null);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [privacy, setPrivacy] = useState<PrivacySettingsState>({ storyVisibility: "friends", allowFriendRequests: true, showOnlineStatus: true });
  const [loadingPrivacy, setLoadingPrivacy] = useState(true);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Session[]>("/sessions");
      setSessions(data);
    } catch {
      toast.error("Không tải được danh sách phiên đăng nhập");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBlockedUsers = useCallback(async () => {
    setLoadingBlocked(true);
    try {
      setBlockedUsers(await blockService.list());
    } catch {
      toast.error("Không tải được danh sách đã chặn");
    } finally {
      setLoadingBlocked(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
    void loadBlockedUsers();
    void privacyService.get().then(setPrivacy).catch(() => toast.error("Không tải được cài đặt quyền riêng tư")).finally(() => setLoadingPrivacy(false));
  }, [loadSessions, loadBlockedUsers]);

  const updatePrivacy = async (settings: Partial<PrivacySettingsState>) => {
    setSavingPrivacy(true);
    try {
      setPrivacy(await privacyService.update(settings));
      toast.success("Đã lưu cài đặt quyền riêng tư");
    } catch {
      toast.error("Không lưu được cài đặt quyền riêng tư");
    } finally {
      setSavingPrivacy(false);
    }
  };

  const unblockUser = async (blockedUser: BlockedUser) => {
    setUnblockingId(blockedUser._id);
    try {
      await blockService.unblock(blockedUser._id);
      setBlockedUsers((current) => current.filter((item) => item._id !== blockedUser._id));
      await Promise.all([getFriends(), fetchConversations()]);
      toast.success(`Đã bỏ chặn ${blockedUser.displayName}`);
      setPendingPrivacyAction(null);
    } catch {
      toast.error("Không bỏ chặn được người dùng");
    } finally {
      setUnblockingId(null);
    }
  };

  const revokeSession = async (session: Session) => {
    setRevokingId(session.id);
    try {
      await api.delete(`/sessions/${session.id}`);
      setSessions((current) => current.filter((item) => item.id !== session.id));
      toast.success("Đã đăng xuất phiên này");
      setPendingPrivacyAction(null);
    } catch {
      toast.error("Không thể đăng xuất phiên này");
    } finally {
      setRevokingId(null);
    }
  };

  const confirmPrivacyAction = async () => {
    if (!pendingPrivacyAction) return;
    if (pendingPrivacyAction.type === "unblock") await unblockUser(pendingPrivacyAction.user);
    else await revokeSession(pendingPrivacyAction.session);
  };

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu mới nhập lại chưa khớp");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Mật khẩu mới cần có ít nhất 6 ký tự");
      return;
    }
    setChangingPassword(true);
    try {
      const { data } = await api.post("/users/me/password", { currentPassword, newPassword });
      toast.success(data.message || "Đã đổi mật khẩu");
      setPasswordDialogOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      void loadSessions();
    } catch (error) {
      const message = axios.isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : null;
      toast.error(message || "Không đổi được mật khẩu. Hãy thử lại.");
    } finally {
      setChangingPassword(false);
    }
  };

  const deleteAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (deleteConfirmation !== "XOA TAI KHOAN") {
      toast.error("Hãy nhập chính xác XOA TAI KHOAN để xác nhận");
      return;
    }
    setDeletingAccount(true);
    try {
      const { data } = await api.delete("/users/me", {
        data: { currentPassword: deletePassword, confirmation: deleteConfirmation },
      });
      toast.success(data.message || "Tài khoản đã được xóa");
      useAuthStore.getState().clearState();
      window.location.assign("/signin");
    } catch (error) {
      const message = axios.isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : null;
      toast.error(message || "Không xóa được tài khoản. Hãy thử lại.");
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Shield className="size-5 text-primary" />Quyền riêng tư</CardTitle>
          <CardDescription>Quản lý quyền chia sẻ ảnh và lời mời kết bạn.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="story-privacy">Ảnh chỉ mình tôi</Label>
              <p className="text-sm text-muted-foreground">Khi bật, ảnh đăng trên trang chủ chỉ hiển thị với bạn.</p>
            </div>
            <Switch id="story-privacy" checked={privacy.storyVisibility === "private"} disabled={loadingPrivacy || savingPrivacy} onCheckedChange={(checked) => void updatePrivacy({ storyVisibility: checked ? "private" : "friends" })} />
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="friend-request-privacy">Nhận lời mời kết bạn</Label>
              <p className="text-sm text-muted-foreground">Khi tắt, người khác không thể gửi lời mời kết bạn mới cho bạn.</p>
            </div>
            <Switch id="friend-request-privacy" checked={privacy.allowFriendRequests} disabled={loadingPrivacy || savingPrivacy} onCheckedChange={(checked) => void updatePrivacy({ allowFriendRequests: checked })} />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Shield className="size-5 text-primary" />Mật khẩu</CardTitle>
          <CardDescription>Đổi mật khẩu để bảo vệ tài khoản. Các thiết bị khác sẽ cần đăng nhập lại.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="outline" onClick={() => setPasswordDialogOpen(true)}>Đổi mật khẩu</Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/40 bg-destructive/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive"><ShieldAlert className="size-5" />Xóa tài khoản</CardTitle>
          <CardDescription>Xóa hồ sơ, ảnh trong thư viện, bạn bè và tin nhắn riêng của bạn. Tin nhắn bạn gửi trong nhóm cũng sẽ bị xóa. Thao tác này không thể hoàn tác.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="destructive" onClick={() => setDeleteDialogOpen(true)}>Xóa tài khoản của tôi</Button>
        </CardContent>
      </Card>

      <Dialog open={deleteDialogOpen} onOpenChange={(open) => {
        if (!deletingAccount) setDeleteDialogOpen(open);
        if (!open && !deletingAccount) {
          setDeletePassword("");
          setDeleteConfirmation("");
        }
      }}>
        <DialogContent>
          <form onSubmit={deleteAccount} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-destructive">Xóa tài khoản vĩnh viễn?</DialogTitle>
              <DialogDescription>Hồ sơ và dữ liệu riêng của bạn sẽ bị xóa. Tin nhắn trong trò chuyện riêng sẽ bị xóa với cuộc trò chuyện đó; tin nhắn bạn gửi trong nhóm cũng bị xóa.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="delete-account-password">Mật khẩu hiện tại</Label>
              <Input id="delete-account-password" type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="delete-account-confirmation">Nhập XOA TAI KHOAN để xác nhận</Label>
              <Input id="delete-account-confirmation" autoComplete="off" value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDeleteDialogOpen(false)} disabled={deletingAccount}>Hủy</Button>
              <Button type="submit" variant="destructive" disabled={deletingAccount || !deletePassword || deleteConfirmation !== "XOA TAI KHOAN"}>
                {deletingAccount ? <LoaderCircle className="size-4 animate-spin" /> : <ShieldAlert className="size-4" />}
                Xóa tài khoản vĩnh viễn
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(pendingPrivacyAction)} onOpenChange={(open) => {
        if (!open && !revokingId && !unblockingId) setPendingPrivacyAction(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingPrivacyAction?.type === "unblock" ? `Bỏ chặn ${pendingPrivacyAction.user.displayName}?` : "Đăng xuất phiên này?"}
            </DialogTitle>
            <DialogDescription>
              {pendingPrivacyAction?.type === "unblock"
                ? "Hai bên sẽ cần gửi lại lời mời kết bạn để trở thành bạn bè."
                : "Thiết bị đó sẽ cần đăng nhập lại để tiếp tục sử dụng tài khoản."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={Boolean(revokingId || unblockingId)} onClick={() => setPendingPrivacyAction(null)}>Hủy</Button>
            <Button type="button" variant={pendingPrivacyAction?.type === "unblock" ? "default" : "destructive"} disabled={Boolean(revokingId || unblockingId)} onClick={() => void confirmPrivacyAction()}>
              {revokingId || unblockingId ? <LoaderCircle className="size-4 animate-spin" /> : null}
              {pendingPrivacyAction?.type === "unblock" ? "Bỏ chặn" : "Đăng xuất phiên"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent>
          <form onSubmit={changePassword} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Đổi mật khẩu</DialogTitle>
              <DialogDescription>Nhập mật khẩu hiện tại, sau đó đặt mật khẩu mới.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="current-password">Mật khẩu hiện tại</Label>
              <Input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">Mật khẩu mới</Label>
              <Input id="new-password" type="password" autoComplete="new-password" minLength={6} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
              <p className="text-xs text-muted-foreground">Ít nhất 6 ký tự.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Nhập lại mật khẩu mới</Label>
              <Input id="confirm-password" type="password" autoComplete="new-password" minLength={6} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPasswordDialogOpen(false)} disabled={changingPassword}>Hủy</Button>
              <Button type="submit" disabled={changingPassword}>{changingPassword ? <LoaderCircle className="size-4 animate-spin" /> : null}Cập nhật mật khẩu</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Phiên đăng nhập
          </CardTitle>
          <CardDescription>Xem các phiên còn hiệu lực và đăng xuất thiết bị bạn không còn sử dụng.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Phiên hiện tại được đánh dấu để bạn nhận biết.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadSessions()} disabled={loading}>
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Đang tải phiên...</div>
        ) : sessions.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">Không tìm thấy phiên đăng nhập còn hiệu lực.</p>
        ) : sessions.map((session) => (
          <div key={session.id} className="flex flex-col gap-3 rounded-lg border border-border/40 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <Laptop className="mt-1 size-5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="font-medium">{session.current ? "Thiết bị này · Phiên hiện tại" : "Phiên đăng nhập khác"}</p>
                <p className="text-sm text-muted-foreground">Tạo lúc {formatDate(session.createdAt)}</p>
                <p className="text-sm text-muted-foreground">Cập nhật phiên {formatDate(session.lastActiveAt)} · Hết hạn {formatDate(session.expiresAt)}</p>
              </div>
            </div>
            {!session.current && (
              <Button type="button" variant="outline" size="sm" className="shrink-0" disabled={revokingId === session.id} onClick={() => setPendingPrivacyAction({ type: "revoke-session", session })}>
                {revokingId === session.id ? <LoaderCircle className="size-4 animate-spin" /> : <LogOut className="size-4" />}
                Đăng xuất
              </Button>
            )}
          </div>
        ))}
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldBan className="size-5 text-destructive" />
            Người dùng đã chặn
          </CardTitle>
          <CardDescription>Hai bên không thể nhắn tin riêng khi đang chặn. Quan hệ bạn bè và lịch sử trò chuyện vẫn được giữ lại.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loadingBlocked ? (
            <div className="flex items-center gap-2 py-3 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Đang tải danh sách...</div>
          ) : blockedUsers.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">Bạn chưa chặn ai.</p>
          ) : blockedUsers.map((blockedUser) => (
            <div key={blockedUser._id} className="flex items-center justify-between gap-3 rounded-lg border border-border/40 p-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{blockedUser.displayName}</p>
                <p className="truncate text-sm text-muted-foreground">@{blockedUser.username}</p>
              </div>
              <Button type="button" variant="outline" size="sm" disabled={unblockingId === blockedUser._id} onClick={() => setPendingPrivacyAction({ type: "unblock", user: blockedUser })}>
                {unblockingId === blockedUser._id && <LoaderCircle className="size-4 animate-spin" />}
                Bỏ chặn
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

export default PrivacySettings;
