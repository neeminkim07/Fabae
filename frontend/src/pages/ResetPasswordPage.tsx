import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/services/authService";

const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const token = useMemo(() => new URLSearchParams(window.location.search).get("token") ?? "", []);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      toast.error("Liên kết đặt lại mật khẩu bị thiếu hoặc không hợp lệ.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu nhập lại chưa khớp.");
      return;
    }
    if (newPassword.length < 6 || new TextEncoder().encode(newPassword).byteLength > 72) {
      toast.error("Mật khẩu cần có ít nhất 6 ký tự và tối đa 72 byte UTF-8.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await authService.resetPassword(token, newPassword);
      toast.success(result.message);
      navigate("/signin", { replace: true });
    } catch {
      toast.error("Liên kết đặt lại không hợp lệ, đã dùng hoặc hết hạn.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-8 sm:px-6">
      <Card className="w-full max-w-md">
        <CardHeader className="gap-3">
          <Link to="/signin" className="mb-2 flex w-fit items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <img src="/logo.svg" alt="" className="h-7 w-7" />
            <span className="font-semibold text-foreground">Fabae</span>
          </Link>
          <CardTitle className="text-2xl font-semibold tracking-tight">Đặt mật khẩu mới</CardTitle>
          <CardDescription>Liên kết chỉ dùng một lần và có hiệu lực trong 30 phút.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {token ? (
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">Mật khẩu mới</Label>
                <Input id="new-password" type="password" autoComplete="new-password" minLength={6} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Nhập lại mật khẩu</Label>
                <Input id="confirm-password" type="password" autoComplete="new-password" minLength={6} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Đang cập nhật..." : "Đặt mật khẩu mới"}</Button>
            </form>
          ) : (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm leading-6 text-destructive">Liên kết bị thiếu. Hãy yêu cầu đặt lại mật khẩu lần nữa.</p>
          )}
          <p className="text-center text-sm"><Link to="/forgot-password" className="underline underline-offset-4">Yêu cầu liên kết mới</Link></p>
        </CardContent>
      </Card>
    </main>
  );
};

export default ResetPasswordPage;
