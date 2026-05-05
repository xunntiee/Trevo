import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useApiContext } from "@/hooks/use-api-context";
import {
  createApiKey,
  getApiErrorMessage,
  listApiKeys,
  revokeApiKey,
} from "@/lib/api-client";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function ApiKeysPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [allowedIps, setAllowedIps] = useState("");
  const [allowedOrigins, setAllowedOrigins] = useState("");
  const [rawKey, setRawKey] = useState<string | null>(null);

  const keysQuery = useQuery({
    queryKey: ["api-keys", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listApiKeys(context);
    },
    enabled: Boolean(context),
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
      toast.success("API key created");
      setRawKey(data.rawKey);
      setIsDialogOpen(false);
      setName("");
      setAllowedIps("");
      setAllowedOrigins("");
      await queryClient.invalidateQueries({ queryKey: ["api-keys", context?.organizationId] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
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
      toast.success("API key revoked");
      await queryClient.invalidateQueries({ queryKey: ["api-keys", context?.organizationId] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 3) {
      toast.error("Name must be at least 3 characters");
      return;
    }
    createMutation.mutate();
  };

  const copyRawKey = async () => {
    if (!rawKey) {
      return;
    }
    await navigator.clipboard.writeText(rawKey);
    toast.success("API key copied");
  };

  if (isPending) {
    return <p className="text-sm text-muted-foreground">Loading workspace context...</p>;
  }

  if (!context) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-destructive">
          Missing workspace context. Please select an organization first.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">API Keys</CardTitle>
          <Button onClick={() => setIsDialogOpen(true)}>
            <KeyRound className="mr-1 size-4" />
            Create key
          </Button>
        </CardHeader>
        <CardContent>
          {keysQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading API keys...</p>
          ) : keysQuery.isError ? (
            <p className="text-sm text-destructive">{getApiErrorMessage(keysQuery.error)}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Prefix</TableHead>
                  <TableHead>Last used</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(keysQuery.data ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">
                      No API keys.
                    </TableCell>
                  </TableRow>
                ) : (
                  (keysQuery.data ?? []).map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.keyPrefix}...</TableCell>
                      <TableCell>{item.lastUsedAt ? new Date(item.lastUsedAt).toLocaleString() : "-"}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => revokeMutation.mutate(item.id)}
                          disabled={revokeMutation.isPending}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create API key</DialogTitle>
            <DialogDescription>
              Raw key is shown once after creation. Save it immediately.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="api-key-name">Name</Label>
              <Input
                id="api-key-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Partner integration key"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="api-key-ips">Allowed IPs (comma separated)</Label>
              <Input
                id="api-key-ips"
                value={allowedIps}
                onChange={(event) => setAllowedIps(event.target.value)}
                placeholder="127.0.0.1, 10.0.0.5"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="api-key-origins">Allowed origins (comma separated)</Label>
              <Input
                id="api-key-origins"
                value={allowedOrigins}
                onChange={(event) => setAllowedOrigins(event.target.value)}
                placeholder="https://shop.example.com"
              />
            </div>

            <DialogFooter>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Creating..." : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(rawKey)} onOpenChange={(open) => !open && setRawKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New API key</DialogTitle>
            <DialogDescription>Copy this key now. It will not be shown again.</DialogDescription>
          </DialogHeader>
          <div className="rounded-md border border-border bg-muted/40 p-3 text-sm font-mono break-all">
            {rawKey}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={copyRawKey}>
              <Copy className="mr-1 size-4" />
              Copy
            </Button>
            <Button onClick={() => setRawKey(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
