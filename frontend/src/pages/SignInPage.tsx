import { SigninForm } from "@/components/auth/signin-form";

const SignInPage = () => {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-8 sm:px-6">
      <div className="w-full max-w-md">
        <SigninForm />
      </div>
    </main>
  );
};

export default SignInPage;
