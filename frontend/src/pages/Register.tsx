import { SignupForm } from "@/components/signup-form";
import { authClient } from "@/lib/auth-client";
import { Navigate } from "react-router-dom";

export default function RegisterPage() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center bg-gray-50 dark:bg-zinc-950">
        <div className="size-8 animate-spin rounded-full border-4 border-muted border-t-primary" />
      </div>
    );
  }

  if (session?.user) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10 bg-gray-50 dark:bg-zinc-950">
      <div className="w-full max-w-4xl">
        <SignupForm />
      </div>
    </div>
  );
}
