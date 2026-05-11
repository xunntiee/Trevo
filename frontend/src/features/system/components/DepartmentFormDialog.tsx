import { useEffect, useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type {
  WorkspaceDepartment,
  WorkspaceDepartmentPayload,
  WorkspaceMember,
} from "@/lib/api-client";
import { workspaceDepartmentFormSchema } from "@/lib/form-schemas";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

type DepartmentFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department: WorkspaceDepartment | null;
  departments: WorkspaceDepartment[];
  members: WorkspaceMember[];
  isPending?: boolean;
  onSubmit: (values: WorkspaceDepartmentPayload) => Promise<void>;
};

export function DepartmentFormDialog({
  open,
  onOpenChange,
  department,
  departments,
  members,
  isPending = false,
  onSubmit,
}: DepartmentFormDialogProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [parentDepartmentId, setParentDepartmentId] = useState("none");
  const [managerMemberId, setManagerMemberId] = useState("none");
  const [isActive, setIsActive] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) {
      return;
    }

    setName(department?.name ?? "");
    setCode(department?.code ?? "");
    setDescription(department?.description ?? "");
    setParentDepartmentId(department?.parentDepartmentId ?? "none");
    setManagerMemberId(department?.managerMemberId ?? "none");
    setIsActive(department?.isActive ?? true);
    setFieldErrors({});
  }, [department, open]);

  const availableDepartments = useMemo(
    () => departments.filter((item) => item.id !== department?.id),
    [department?.id, departments],
  );

  async function handleSubmit() {
    const parsed = workspaceDepartmentFormSchema.safeParse({
      name,
      code,
      description,
      parentDepartmentId: parentDepartmentId === "none" ? null : parentDepartmentId,
      managerMemberId: managerMemberId === "none" ? null : managerMemberId,
      isActive,
    });

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    if (department && parsed.data.parentDepartmentId === department.id) {
      setFieldErrors({
        parentDepartmentId: "A department cannot be its own parent.",
      });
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
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{department ? "Edit department" : "Create department"}</DialogTitle>
          <DialogDescription>
            Keep internal structure explicit so member assignment and reporting stay coherent.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="department-name">Department name</Label>
              <Input
                id="department-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Sales operations"
              />
              {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="department-code">Code</Label>
              <Input
                id="department-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="SALES-OPS"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="department-description">Description</Label>
            <Textarea
              id="department-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Responsibility scope or internal purpose"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="department-parent">Parent department</Label>
              <Select value={parentDepartmentId} onValueChange={setParentDepartmentId}>
                <SelectTrigger id="department-parent">
                  <SelectValue placeholder="No parent" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No parent</SelectItem>
                  {availableDepartments.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.parentDepartmentId ? (
                <p className="text-xs text-destructive">{fieldErrors.parentDepartmentId}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="department-manager">Manager</Label>
              <Select value={managerMemberId} onValueChange={setManagerMemberId}>
                <SelectTrigger id="department-manager">
                  <SelectValue placeholder="No manager" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No manager</SelectItem>
                  {members.map((item) => (
                    <SelectItem key={item.memberId} value={item.memberId}>
                      {item.name} ({item.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-border/70 p-3">
            <Checkbox
              id="department-active"
              checked={isActive}
              onCheckedChange={(checked) => setIsActive(Boolean(checked))}
            />
            <div>
              <Label htmlFor="department-active">Active department</Label>
              <p className="text-xs text-muted-foreground">
                Inactive departments remain visible for historical reference.
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={isPending} onClick={() => void handleSubmit()}>
            {isPending ? (
              <>
                <LoaderCircle className="mr-2 size-4 animate-spin" />
                Saving...
              </>
            ) : department ? (
              "Save department"
            ) : (
              "Create department"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
