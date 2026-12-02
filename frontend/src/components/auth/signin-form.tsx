import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {z} from 'zod';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import { useAuthStore } from "@/stores/useAuthStore";
import { useNavigate } from "react-router";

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
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden p-0 border-border">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form className="p-6 md:p-8" onSubmit={handleSubmit(onSubmit)}>
            <div className="flex flex-col gap-6">
              {/*header và logo*/}
              <div className="flex flex-col items-center text-center gap-2">
                <a href="/" className="mx-auto block w-fit text-center">
                  <img src="/logo.svg" alt="logo" />
                </a>

                <h1 className="text-2xl font-bold">Chào mừng quay lại</h1>
                <p className="text-muted-foreground text-balance">
                  Đăng nhập vào tài khoản Fabae của bạn
                </p>
              </div>

              {/* email or username */}
              <div className="flex flex-col gap-3">
                <label htmlFor="identifier" className="block text-sm">
                  Email hoặc tên đăng nhập
                </label>
                <Input type="text" id="identifier" autoComplete="username" placeholder="email@example.com hoặc username" {...register("identifier")}/>
                {errors.identifier &&(
                    <p className="text-destructive text-sm">
                      {errors.identifier.message}
                    </p>
                  )}
              </div>

              {/*password*/}
              <div className="flex flex-col gap-3">
                <label htmlFor="password" className="block text-sm">
                  Mật khẩu
                </label>
                <Input type="password" id="password" {...register("password")}/>
                {errors.password &&(
                    <p className="text-destructive text-sm">
                      {errors.password.message}
                    </p>
                  )}
              </div>

              <div className="-mt-3 text-right text-sm">
                <a href="/forgot-password" className="underline underline-offset-4">Quên mật khẩu?</a>
              </div>

              {/*nút đăng nhập */}
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                Đăng nhập
              </Button>

              <div className="text-center text-sm">
                Chưa có tài khoản?{" "}
                <a href="/signup" className="underline underline-offset-4">Đăng ký</a>
              </div>

            </div>
          </form>
          <div className="relative hidden bg-muted md:block">
            <img
              src="/placeholder.png"
              alt="Image"
              className="absolute top-1/2 -translate-y-1/2 object-cover"
            />
          </div>
        </CardContent>
      </Card>
      <div className="text-xs text-balance px-6 text-center *:[a]:hover:text-primary text-muted-foreground *:[a]:underline *:[a]:underline-offetset-4">
        Việc sử dụng Fabae tuân theo <a href="/terms">Điều khoản dịch vụ</a>{" "}
        và <a href="/privacy">Chính sách bảo mật</a>.
      </div>
    </div>
  );
}
