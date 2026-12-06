import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Label } from "../ui/label";
import { useAuthStore } from "@/stores/useAuthStore";
import { Link, useNavigate } from "react-router";

const signUpSchema = z.object({
  firstname: z.string().trim().min(1, "Tên bắt buộc phải có").max(80, "Tên tối đa 80 ký tự"),
  lastname: z.string().trim().min(1, "Họ bắt buộc phải có").max(80, "Họ tối đa 80 ký tự"),
  username: z.string().trim().min(3, "Tên đăng nhập phải có ít nhất 3 ký tự").max(40, "Tên đăng nhập tối đa 40 ký tự")
    .regex(/^[a-zA-Z0-9_.]+$/, "Username chỉ gồm chữ, số, dấu chấm hoặc gạch dưới"),
  email: z.email("Email không hợp lệ").max(254, "Email tối đa 254 ký tự"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự")
    .refine((value) => new TextEncoder().encode(value).byteLength <= 72, "Mật khẩu tối đa 72 byte UTF-8"),
  confirmPassword: z.string().min(1, "Hãy nhập lại mật khẩu"),
  acceptedTerms: z.boolean().refine((accepted) => accepted, "Bạn cần đồng ý với Điều khoản và Chính sách bảo mật"),
}).refine((values) => values.password === values.confirmPassword, {
  path: ["confirmPassword"],
  message: "Mật khẩu nhập lại chưa khớp",
});

type SignUpFormValues = z.infer<typeof signUpSchema>;

export function SignupForm({ className, ...props }: React.ComponentProps<"div">) {
  const { signUp } = useAuthStore();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
  });

  const onSubmit = async (data: SignUpFormValues) => {
    const { firstname, lastname, username, email, password, acceptedTerms } = data;

    // gọi backend để signup
    if (await signUp(username, password, email, firstname, lastname, acceptedTerms)) navigate("/signin");
  };

  return (
    <div
      className={cn("flex flex-col gap-5", className)}
      {...props}
    >
      <Card className="border-border/80 bg-card shadow-sm">
        <CardContent className="p-0">
          <form
            className="p-6 sm:p-8"
            onSubmit={handleSubmit(onSubmit)}
          >
            <div className="flex flex-col gap-6">
              {/* header - logo */}
              <div className="flex flex-col items-center text-center gap-2">
                <Link
                  to="/"
                  className="mx-auto block w-fit rounded-sm text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <img
                    src="/logo.svg"
                    alt="Fabae"
                    className="h-10 w-10"
                  />
                </Link>

                <h1 className="text-2xl font-bold">Tạo tài khoản Fabae</h1>
                <p className="text-muted-foreground text-balance">
                  Chào mừng bạn! Hãy đăng ký để bắt đầu!
                </p>
              </div>

              {/* họ & tên */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label
                    htmlFor="lastname"
                    className="block text-sm"
                  >
                    Họ
                  </Label>
                  <Input
                    type="text"
                    id="lastname"
                    autoComplete="family-name"
                    aria-invalid={!!errors.lastname}
                    aria-describedby={errors.lastname ? "lastname-error" : undefined}
                    {...register("lastname")}
                  />

                  {errors.lastname && (
                    <p id="lastname-error" className="error-message" role="alert">{errors.lastname.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="firstname"
                    className="block text-sm"
                  >
                    Tên
                  </Label>
                  <Input
                    type="text"
                    id="firstname"
                    autoComplete="given-name"
                    aria-invalid={!!errors.firstname}
                    aria-describedby={errors.firstname ? "firstname-error" : undefined}
                    {...register("firstname")}
                  />
                  {errors.firstname && (
                    <p id="firstname-error" className="error-message" role="alert">{errors.firstname.message}</p>
                  )}
                </div>
              </div>

              {/* username */}
              <div className="space-y-2">
                <Label
                  htmlFor="username"
                  className="block text-sm"
                >
                  Tên đăng nhập
                </Label>
                <Input
                  type="text"
                  id="username"
                  placeholder="username"
                  autoComplete="username"
                  aria-invalid={!!errors.username}
                  aria-describedby={errors.username ? "username-error" : undefined}
                  {...register("username")}
                />
                {errors.username && (
                  <p id="username-error" className="error-message" role="alert">{errors.username.message}</p>
                )}
              </div>

              {/* email */}
              <div className="space-y-2">
                <Label
                  htmlFor="email"
                  className="block text-sm"
                >
                  Email
                </Label>
                <Input
                  type="email"
                  id="email"
                  placeholder="m@gmail.com"
                  autoComplete="email"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  {...register("email")}
                />
                {errors.email && (
                  <p id="email-error" className="error-message" role="alert">{errors.email.message}</p>
                )}
              </div>

              {/* password */}
              <div className="space-y-2">
                <Label
                  htmlFor="password"
                  className="block text-sm"
                >
                  Mật khẩu
                </Label>
                <Input
                  type="password"
                  id="password"
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? "signup-password-error" : undefined}
                  {...register("password")}
                />
                {errors.password && (
                  <p id="signup-password-error" className="error-message" role="alert">{errors.password.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="block text-sm">Nhập lại mật khẩu</Label>
                <Input type="password" id="confirmPassword" autoComplete="new-password" aria-invalid={!!errors.confirmPassword} aria-describedby={errors.confirmPassword ? "confirm-password-error" : undefined} {...register("confirmPassword")} />
                {errors.confirmPassword && <p id="confirm-password-error" className="error-message" role="alert">{errors.confirmPassword.message}</p>}
              </div>

              <div className="space-y-2">
                <label htmlFor="acceptedTerms" className="flex items-start gap-2 text-sm leading-6 text-muted-foreground">
                  <input id="acceptedTerms" type="checkbox" className="mt-1 size-4 shrink-0 accent-primary" {...register("acceptedTerms")} />
                  <span>
                    Tôi đồng ý với <Link to="/terms" target="_blank" rel="noreferrer" className="text-foreground underline underline-offset-4">Điều khoản dịch vụ</Link> và <Link to="/privacy" target="_blank" rel="noreferrer" className="text-foreground underline underline-offset-4">Chính sách bảo mật</Link>.
                  </span>
                </label>
                {errors.acceptedTerms && <p className="error-message" role="alert">{errors.acceptedTerms.message}</p>}
              </div>

              {/* nút đăng ký */}
              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting}
              >
                Tạo tài khoản
              </Button>

              <div className="text-center text-sm text-muted-foreground">
                Đã có tài khoản?{" "}
                <Link to="/signin" className="font-medium text-foreground underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  Đăng nhập
                </Link>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
