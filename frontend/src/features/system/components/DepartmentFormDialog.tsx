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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SafeDialogContent } from "@/components/safe-dialog-content";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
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
  const [initialSnapshot, setInitialSnapshot] = useState<string>("");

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

    setInitialSnapshot(
      JSON.stringify({
        name: department?.name ?? "",
        code: department?.code ?? "",
        description: department?.description ?? "",
        parentDepartmentId: department?.parentDepartmentId ?? "none",
        managerMemberId: department?.managerMemberId ?? "none",
        isActive: department?.isActive ?? true,
      }),
    );
  }, [department, open]);

  const currentSnapshot = JSON.stringify({
    name,
    code,
    description,
    parentDepartmentId,
    managerMemberId,
    isActive,
  });
  const isDirty = open && initialSnapshot !== "" && currentSnapshot !== initialSnapshot;
  useUnsavedChangesWarning(isDirty);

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
        parentDepartmentId: "Phòng ban không thể là cha của chính nó.",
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
      <SafeDialogContent
        isDirty={isDirty}
        className="max-h-[92vh] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>{department ? "Sửa phòng ban" : "Tạo phòng ban"}</DialogTitle>
          <DialogDescription>
            Giữ cơ cấu nội bộ rõ ràng để phân công nhân sự và báo cáo luôn chính xác.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="department-name">Tên phòng ban</Label>
              <Input
                id="department-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Phòng kinh doanh"
              />
              {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="department-code">Mã phòng ban</Label>
              <Input
                id="department-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="KD-OPS"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="department-description">Mô tả</Label>
            <Textarea
              id="department-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Phạm vi trách nhiệm hoặc mục đích nội bộ"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="department-parent">Phòng ban cha</Label>
              <Select value={parentDepartmentId} onValueChange={setParentDepartmentId}>
                <SelectTrigger id="department-parent">
                  <SelectValue placeholder="Không có" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Không có</SelectItem>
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
              <Label htmlFor="department-manager">Quản lý</Label>
              <Select value={managerMemberId} onValueChange={setManagerMemberId}>
                <SelectTrigger id="department-manager">
                  <SelectValue placeholder="Chưa có quản lý" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Chưa có quản lý</SelectItem>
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
              <Label htmlFor="department-active">Phòng ban đang hoạt động</Label>
              <p className="text-xs text-muted-foreground">
                Phòng ban không hoạt động vẫn hiển thị để tham chiếu lịch sử.
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button disabled={isPending} onClick={() => void handleSubmit()}>
            {isPending ? (
              <>
                <LoaderCircle className="mr-2 size-4 animate-spin" />
                Đang lưu...
              </>
            ) : department ? (
              "Lưu phòng ban"
            ) : (
              "Tạo phòng ban"
            )}
          </Button>
        </DialogFooter>
      </SafeDialogContent>
    </Dialog>
  );
}
