import { useEffect, useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type {
  WorkspaceJobRole,
  WorkspaceJobRolePayload,
} from "@/lib/api-client";
import { workspaceJobRoleFormSchema } from "@/lib/form-schemas";
import {
  countEnabledWorkspacePermissions,
  createEmptyWorkspacePermissionMatrix,
  workspacePermissionGroups,
  type WorkspacePermissionAction,
  type WorkspacePermissionMatrix,
  type WorkspacePermissionResource,
} from "@/lib/workspace-permissions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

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

type JobRoleFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobRole: WorkspaceJobRole | null;
  isPending?: boolean;
  onSubmit: (values: WorkspaceJobRolePayload) => Promise<void>;
};

export function JobRoleFormDialog({
  open,
  onOpenChange,
  jobRole,
  isPending = false,
  onSubmit,
}: JobRoleFormDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [permissions, setPermissions] = useState<WorkspacePermissionMatrix>(
    createEmptyWorkspacePermissionMatrix(),
  );
  const [isActive, setIsActive] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) {
      return;
    }

    setName(jobRole?.name ?? "");
    setDescription(jobRole?.description ?? "");
    setPermissions(jobRole?.permissions ?? createEmptyWorkspacePermissionMatrix());
    setIsActive(jobRole?.isActive ?? true);
    setFieldErrors({});
  }, [jobRole, open]);

  const enabledPermissionCount = useMemo(
    () => countEnabledWorkspacePermissions(permissions),
    [permissions],
  );

  function togglePermission(
    resource: WorkspacePermissionResource,
    action: WorkspacePermissionAction,
    checked: boolean,
  ) {
    setPermissions((current) => ({
      ...current,
      [resource]: {
        ...current[resource],
        view:
          action === "view"
            ? checked
            : checked
              ? true
              : current[resource].view,
        create:
          action === "view" && !checked
            ? false
            : action === "create"
              ? checked
              : current[resource].create,
        update:
          action === "view" && !checked
            ? false
            : action === "update"
              ? checked
              : current[resource].update,
        delete:
          action === "view" && !checked
            ? false
            : action === "delete"
              ? checked
              : current[resource].delete,
      },
    }));
  }

  async function handleSubmit() {
    const parsed = workspaceJobRoleFormSchema.safeParse({
      name,
      description,
      permissions,
      isActive,
    });

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});

    try {
      await onSubmit(parsed.data);
    } catch {
      return;
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{jobRole ? "Cap nhat vai tro" : "Them vai tro moi"}</DialogTitle>
          <DialogDescription>
            Tick quyen nao thi role do se su dung duoc chuc nang tuong ung trong Trevo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="job-role-name">Ten vai tro</Label>
                <Input
                  id="job-role-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Vi du: Quan ly khu vuc, Nhan vien kho..."
                />
                {fieldErrors.name ? (
                  <p className="text-xs text-destructive">{fieldErrors.name}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="job-role-description">Mo ta</Label>
                <Textarea
                  id="job-role-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Mo ta trach nhiem, pham vi cong viec, muc tieu..."
                />
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-muted/15 p-4">
              <p className="text-sm font-medium">Tom tat quyen</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {enabledPermissionCount} quyen dang bat
              </p>

              <Separator className="my-4" />

              <div className="flex items-start gap-3">
                <Checkbox
                  id="job-role-active"
                  checked={isActive}
                  onCheckedChange={(checked) => setIsActive(checked === true)}
                />
                <div>
                  <Label htmlFor="job-role-active">Vai tro dang hoat dong</Label>
                  <p className="text-xs text-muted-foreground">
                    Tat di neu khong muon tiep tuc gan role nay cho thanh vien.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <Label>Phan quyen</Label>
              <p className="mt-1 text-sm text-muted-foreground">
                Cac quyen duoi day duoc dung truc tiep de mo khoa menu, page va action.
              </p>
            </div>

            <div className="space-y-4">
              {workspacePermissionGroups.map((group) => (
                <div key={group.id} className="rounded-2xl border border-border/70 p-4">
                  <div className="space-y-1">
                    <p className="font-medium">{group.title}</p>
                    <p className="text-sm text-muted-foreground">{group.description}</p>
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {group.fields.map((field) => {
                      const checkboxId = `${group.id}-${field.resource}-${field.action}`;
                      return (
                        <label
                          key={checkboxId}
                          htmlFor={checkboxId}
                          className="flex items-start gap-3 rounded-xl border border-border/70 px-3 py-3"
                        >
                          <Checkbox
                            id={checkboxId}
                            checked={permissions[field.resource][field.action]}
                            onCheckedChange={(checked) =>
                              togglePermission(
                                field.resource,
                                field.action,
                                checked === true,
                              )
                            }
                          />
                          <div>
                            <p className="text-sm font-medium">{field.label}</p>
                            {field.description ? (
                              <p className="text-xs text-muted-foreground">
                                {field.description}
                              </p>
                            ) : null}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Huy
          </Button>
          <Button disabled={isPending} onClick={() => void handleSubmit()}>
            {isPending ? (
              <>
                <LoaderCircle className="mr-2 size-4 animate-spin" />
                Dang luu...
              </>
            ) : jobRole ? (
              "Luu vai tro"
            ) : (
              "Tao vai tro"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
