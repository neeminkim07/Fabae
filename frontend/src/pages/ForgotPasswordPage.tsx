import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/services/authService";

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [developmentResetUrl, setDevelopmentResetUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setDevelopmentResetUrl("");
    try {
      const result = await authService.requestPasswordReset(email.trim());
      setMessage(result.message);
      setDevelopmentResetUrl(result.developmentResetUrl ?? "");
    } catch {
      toast.error("Không thể xử lý yêu cầu lúc này. Hãy thử lại sau.");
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
          <CardTitle className="text-2xl font-semibold tracking-tight">Quên mật khẩu</CardTitle>
          <CardDescription>Nhập email tài khoản để lấy liên kết đặt lại mật khẩu.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reset-email">Email</Label>
              <Input id="reset-email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Đang gửi yêu cầu..." : "Gửi liên kết đặt lại"}</Button>
          </form>
          {message && <p role="status" className="rounded-md border border-border bg-muted/40 p-3 text-sm leading-6">{message}</p>}
          {developmentResetUrl && (
            <div className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
              <p>Chế độ local không gửi email. Link dùng một lần này chỉ dành cho môi trường phát triển:</p>
              <a href={developmentResetUrl} className="break-all font-medium underline underline-offset-4">Mở trang đặt lại mật khẩu</a>
            </div>
          )}
          <p className="text-center text-sm"><Link to="/signin" className="underline underline-offset-4">Quay lại đăng nhập</Link></p>
        </CardContent>
      </Card>
    </main>
  );
};

export default ForgotPasswordPage;
