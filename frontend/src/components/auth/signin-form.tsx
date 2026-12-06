import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {z} from 'zod';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import { useAuthStore } from "@/stores/useAuthStore";
import { Link, useNavigate } from "react-router";

const signInSchema = z.object({
  identifier: z.string().trim().min(3, 'Nhập email hoặc username').max(254, 'Email hoặc username quá dài'),
  password: z.string().min(6, "Mật khẩu ít nhất phải có 6 ký tự")
});

type SignInFormValues = z.infer<typeof signInSchema>

export function SigninForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  
  const {signIn} = useAuthStore();
  const navigate = useNavigate();
  const {register, handleSubmit, formState: {errors, isSubmitting}} = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema)
  });

  const onSubmit = async (data: SignInFormValues) => {
    const {identifier, password} = data;
    if (await signIn(identifier, password)) {
      navigate("/");
    }
  };

    return (
    <div className={cn("flex flex-col gap-5", className)} {...props}>
      <Card className="border-border/80 bg-card shadow-sm">
        <CardContent className="p-0">
          <form className="p-6 sm:p-8" onSubmit={handleSubmit(onSubmit)}>
            <div className="flex flex-col gap-6">
              {/*header và logo*/}
              <div className="flex flex-col items-center text-center gap-2">
                <Link to="/" className="mx-auto block w-fit rounded-sm text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <img src="/logo.svg" alt="Fabae" className="h-10 w-10" />
                </Link>

                <h1 className="text-2xl font-bold">Chào mừng quay lại</h1>
                <p className="text-muted-foreground text-balance">
                  Đăng nhập vào tài khoản Fabae của bạn
                </p>
              </div>

              {/* email or username */}
              <div className="space-y-2">
                <Label htmlFor="identifier" className="block text-sm">
                  Email hoặc tên đăng nhập
                </Label>
                <Input type="text" id="identifier" autoComplete="username" placeholder="email@example.com hoặc username" aria-invalid={!!errors.identifier} aria-describedby={errors.identifier ? "identifier-error" : undefined} {...register("identifier")}/>
                {errors.identifier &&(
                    <p id="identifier-error" className="error-message" role="alert">
                      {errors.identifier.message}
                    </p>
                  )}
              </div>

              {/*password*/}
              <div className="space-y-2">
                <Label htmlFor="password" className="block text-sm">
                  Mật khẩu
                </Label>
                <Input type="password" id="password" autoComplete="current-password" aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} {...register("password")}/>
                {errors.password &&(
                    <p id="password-error" className="error-message" role="alert">
                      {errors.password.message}
                    </p>
                  )}
              </div>

              <div className="-mt-3 text-right text-sm">
                <Link to="/forgot-password" className="underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Quên mật khẩu?</Link>
              </div>

              {/*nút đăng nhập */}
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                Đăng nhập
              </Button>

              <div className="text-center text-sm text-muted-foreground">
                Chưa có tài khoản?{" "}
                <Link to="/signup" className="font-medium text-foreground underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Đăng ký</Link>
              </div>

            </div>
          </form>
        </CardContent>
      </Card>
      <div className="px-4 text-center text-xs leading-5 text-muted-foreground [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:text-foreground">
        Việc sử dụng Fabae tuân theo <Link to="/terms">Điều khoản dịch vụ</Link>{" "}
        và <Link to="/privacy">Chính sách bảo mật</Link>.
      </div>
    </div>
  );
}
