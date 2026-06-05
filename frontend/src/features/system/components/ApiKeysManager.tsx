import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, ShieldAlert, Trash2 } from "lucide-react";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createApiKey,
  getApiErrorMessage,
  listApiKeys,
  revokeApiKey,
} from "@/lib/api-client";
import { apiKeyFormSchema } from "@/lib/form-schemas";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function getFieldErrors(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  const nextErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !nextErrors[key]) {
      nextErrors[key] = issue.message;
    }
  }
  return nextErrors;
}

type ApiKeysManagerProps = {
  title?: string;
  description?: string;
};

export function ApiKeysManager({
  title = "API keys",
  description = "Quản lý khóa truy cập cho luồng tích hợp bên ngoài. Khóa chỉ hiển thị một lần và có thể thu hồi an toàn.",
}: ApiKeysManagerProps) {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [allowedIps, setAllowedIps] = useState("");
  const [allowedOrigins, setAllowedOrigins] = useState("");
  const [rawKey, setRawKey] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const canViewApiKeys = can("apiKey", "view") || can("apiKey", "create") || can("apiKey", "update");
  const canCreateApiKeys = can("apiKey", "create");
  const canRevokeApiKeys = can("apiKey", "update");

  const keysQuery = useQuery({
    queryKey: ["api-keys", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listApiKeys(context);
    },
    enabled: Boolean(context && canViewApiKeys),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      const ips = allowedIps
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      const origins = allowedOrigins
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      return createApiKey(context, {
        name: name.trim(),
        allowedIps: ips.length > 0 ? ips : undefined,
        allowedOrigins: origins.length > 0 ? origins : undefined,
      });
    },
    onSuccess: async (data) => {
      showSuccess("Đã tạo API key");
      setRawKey(data.rawKey);
      setIsDialogOpen(false);
      setName("");
      setAllowedIps("");
      setAllowedOrigins("");
      setFieldErrors({});
      await queryClient.invalidateQueries({ queryKey: ["api-keys", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return revokeApiKey(context, id);
    },
    onSuccess: async () => {
      showSuccess("Đã thu hồi API key");
      await queryClient.invalidateQueries({ queryKey: ["api-keys", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = apiKeyFormSchema.safeParse({
      name,
      allowedIps,
      allowedOrigins,
    });

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    createMutation.mutate();
  };

  const copyRawKey = async () => {
    if (!rawKey) {
      return;
    }
    await navigator.clipboard.writeText(rawKey);
    showSuccess("Đã sao chép API key");
  };

  if (isPending || accessPending || keysQuery.isLoading) {
    return <Skeleton className="h-72 rounded-2xl" />;
  }

  if (!context) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-destructive">
          Thiếu ngữ cảnh không gian làm việc. Vui lòng chọn tổ chức trước.
        </p>
      </div>
    );
  }

  if (!canViewApiKeys) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">
          Vai trò hiện tại chưa được cấp quyền xem API keys.
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{title}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
          <Button onClick={() => setIsDialogOpen(true)} disabled={!canCreateApiKeys}>
            <KeyRound className="mr-1 size-4" />
            Tạo khóa
          </Button>
        </CardHeader>
        <CardContent>
          {keysQuery.isError ? (
            <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
              {getApiErrorMessage(keysQuery.error)}
            </div>
          ) : (keysQuery.data ?? []).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 p-8 text-center">
              <ShieldAlert className="mx-auto size-9 text-muted-foreground" />
              <h3 className="mt-3 text-base font-medium">Chưa có API key</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Tạo khóa để luồng API bên ngoài có thể hoạt động với thông tin xác thực thực tế.
              </p>
              <Button className="mt-4" onClick={() => setIsDialogOpen(true)} disabled={!canCreateApiKeys}>
                <KeyRound className="mr-2 size-4" />
                Tạo API key
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tên</TableHead>
                  <TableHead>Tiền tố</TableHead>
                  <TableHead>Lần dùng cuối</TableHead>
                  <TableHead>Bảo mật</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(keysQuery.data ?? []).map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>{item.keyPrefix}...</TableCell>
                    <TableCell>
                      {item.lastUsedAt ? new Date(item.lastUsedAt).toLocaleString() : "-"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {item.allowedIps || item.allowedOrigins
                        ? [
                            item.allowedIps ? `IP: ${item.allowedIps}` : null,
                            item.allowedOrigins ? `Origin: ${item.allowedOrigins}` : null,
                          ]
                            .filter(Boolean)
                            .join(" | ")
                        : "Không giới hạn IP/origin"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => revokeMutation.mutate(item.id)}
                        disabled={revokeMutation.isPending || !canRevokeApiKeys}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setFieldErrors({});
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tạo API key</DialogTitle>
            <DialogDescription>
              Khóa sẽ chỉ hiển thị một lần sau khi tạo. Giới hạn theo IP và origin nếu cần demo tích hợp thực tế hơn.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="api-key-name">Tên</Label>
              <Input
                id="api-key-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Khóa tích hợp đối tác"
              />
              {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="api-key-ips">IP cho phép (phân cách bằng dấu phẩy)</Label>
              <Input
                id="api-key-ips"
                value={allowedIps}
                onChange={(event) => setAllowedIps(event.target.value)}
                placeholder="127.0.0.1, 10.0.0.5"
              />
              {fieldErrors.allowedIps ? <p className="text-xs text-destructive">{fieldErrors.allowedIps}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="api-key-origins">Origin cho phép (phân cách bằng dấu phẩy)</Label>
              <Input
                id="api-key-origins"
                value={allowedOrigins}
                onChange={(event) => setAllowedOrigins(event.target.value)}
                placeholder="https://shop.example.com"
              />
              {fieldErrors.allowedOrigins ? (
                <p className="text-xs text-destructive">{fieldErrors.allowedOrigins}</p>
              ) : null}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={createMutation.isPending || !canCreateApiKeys}>
                {createMutation.isPending ? "Đang tạo..." : "Tạo"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(rawKey)} onOpenChange={(open) => !open && setRawKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>API key mới</DialogTitle>
            <DialogDescription>Sao chép khóa ngay bây giờ. Khóa sẽ không hiển thị lại.</DialogDescription>
          </DialogHeader>
          <div className="rounded-md border border-border bg-muted/40 p-3 text-sm font-mono break-all">
            {rawKey}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={copyRawKey}>
              <Copy className="mr-1 size-4" />
              Sao chép
            </Button>
            <Button onClick={() => setRawKey(null)}>Xong</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
