import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function validatePassword(password: string): string | null {
  if (password.length < 12) return "Mật khẩu phải có ít nhất 12 ký tự";
  if (!/[a-z]/.test(password)) return "Mật khẩu phải có ít nhất 1 chữ thường";
  if (!/[A-Z]/.test(password)) return "Mật khẩu phải có ít nhất 1 chữ hoa";
  if (!/[0-9]/.test(password)) return "Mật khẩu phải có ít nhất 1 chữ số";
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Mật khẩu phải có ít nhất 1 ký tự đặc biệt";
  }
  return null;
}

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  if (!token) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center bg-gray-50 p-6 md:p-10 dark:bg-zinc-950">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-2xl">Liên kết không hợp lệ</CardTitle>
            <CardDescription>
              Liên kết đặt lại mật khẩu bị thiếu hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link to="/forgot-password">Yêu cầu liên kết mới</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validationError = validatePassword(password);
    if (validationError) {
      showError(validationError);
      return;
    }
    if (password !== confirm) {
      showError("Mật khẩu nhập lại không khớp");
      return;
    }

    setLoading(true);
    try {
      const { error } = await authClient.resetPassword({
        token,
        newPassword: password,
      });
      if (error) {
        showError(error.message || "Đặt lại mật khẩu thất bại. Liên kết có thể đã hết hạn.");
        return;
      }

      try {
        await authClient.signOut();
      } catch {
        // Session may already be revoked on the server; ignore sign-out errors here.
      }

      showSuccess("Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.");
      navigate("/login", { replace: true });
    } catch (err) {
      console.error(err);
      showError("Có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-svh w-full items-center justify-center bg-gray-50 p-6 md:p-10 dark:bg-zinc-950">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Đặt lại mật khẩu</CardTitle>
            <CardDescription>Nhập mật khẩu mới cho tài khoản của bạn.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Mật khẩu mới</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  aria-describedby="password-requirements"
                />
                <p id="password-requirements" className="text-xs text-muted-foreground">
                  Tối thiểu 12 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">Nhập lại mật khẩu</Label>
                <Input
                  id="confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Đang lưu..." : "Đặt mật khẩu mới"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
