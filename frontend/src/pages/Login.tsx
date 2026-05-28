import { LoginForm } from "@/components/login-form";
import { authClient } from "@/lib/auth-client";
import { Navigate, useLocation } from "react-router-dom";

export default function LoginPage() {
  const { data: session, isPending } = authClient.useSession();
  const location = useLocation();

  if (isPending) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center bg-gray-50 dark:bg-zinc-950">
        <div className="size-8 animate-spin rounded-full border-4 border-muted border-t-primary" />
      </div>
    );
  }

  if (session?.user) {
    const redirectTo =
      typeof location.state === "object" &&
      location.state !== null &&
      "from" in location.state &&
      typeof location.state.from === "object" &&
      location.state.from !== null &&
      "pathname" in location.state.from &&
      typeof location.state.from.pathname === "string"
        ? location.state.from.pathname
        : "/";

    return <Navigate to={redirectTo} replace />;
  }

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10 bg-gray-50 dark:bg-zinc-950">
      <div className="w-full max-w-4xl">
        <LoginForm />
      </div>
    </div>
  );
}
