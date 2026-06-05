import { useEffect, useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type {
  WorkspaceDepartment,
  WorkspaceJobRole,
  WorkspaceMember,
  WorkspaceMemberProfilePayload,
} from "@/lib/api-client";
import { workspaceMemberProfileFormSchema } from "@/lib/form-schemas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

function toDateInputValue(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  return value.slice(0, 10);
}

function formatWorkspaceRoleLabel(role: string) {
  if (role === "owner") {
    return "Chủ sở hữu";
  }

  if (role === "member") {
    return "Thành viên";
  }

  return role;
}

type WorkspaceMemberProfileDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: WorkspaceMember | null;
  departments: WorkspaceDepartment[];
  jobRoles: WorkspaceJobRole[];
  isPending?: boolean;
  onSubmit: (values: WorkspaceMemberProfilePayload) => Promise<void>;
};

export function WorkspaceMemberProfileDialog({
  open,
  onOpenChange,
  member,
  departments,
  jobRoles,
  isPending = false,
  onSubmit,
}: WorkspaceMemberProfileDialogProps) {
  const [avatarUrl, setAvatarUrl] = useState("");
  const [memberCode, setMemberCode] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState("active");
  const [departmentId, setDepartmentId] = useState("none");
  const [jobRoleId, setJobRoleId] = useState("none");
  const [joinedAt, setJoinedAt] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [initialSnapshot, setInitialSnapshot] = useState<string>("");

  useEffect(() => {
    if (!open) {
      return;
    }

    setAvatarUrl(member?.avatarUrl ?? "");
    setMemberCode(member?.memberCode ?? "");
    setEmployeeCode(member?.employeeCode ?? "");
    setJobTitle(member?.jobTitle ?? "");
    setPhone(member?.phone ?? "");
    setAddress(member?.address ?? "");
    setStatus(member?.status === "inactive" ? "inactive" : "active");
    setDepartmentId(member?.departmentId ?? "none");
    setJobRoleId(member?.jobRoleId ?? "none");
    setJoinedAt(toDateInputValue(member?.joinedAt));
    setFieldErrors({});

    setInitialSnapshot(
      JSON.stringify({
        avatarUrl: member?.avatarUrl ?? "",
        memberCode: member?.memberCode ?? "",
        employeeCode: member?.employeeCode ?? "",
        jobTitle: member?.jobTitle ?? "",
        phone: member?.phone ?? "",
        address: member?.address ?? "",
        status: member?.status === "inactive" ? "inactive" : "active",
        departmentId: member?.departmentId ?? "none",
        jobRoleId: member?.jobRoleId ?? "none",
        joinedAt: toDateInputValue(member?.joinedAt),
      }),
    );
  }, [member, open]);

  const currentSnapshot = JSON.stringify({
    avatarUrl,
    memberCode,
    employeeCode,
    jobTitle,
    phone,
    address,
    status,
    departmentId,
    jobRoleId,
    joinedAt,
  });
  const isDirty = open && initialSnapshot !== "" && currentSnapshot !== initialSnapshot;
  useUnsavedChangesWarning(isDirty);

  const sortedDepartments = useMemo(
    () => [...departments].sort((left, right) => left.name.localeCompare(right.name)),
    [departments],
  );
  const sortedJobRoles = useMemo(
    () => [...jobRoles].sort((left, right) => left.name.localeCompare(right.name)),
    [jobRoles],
  );

  async function handleSubmit() {
    const parsed = workspaceMemberProfileFormSchema.safeParse({
      avatarUrl,
      memberCode,
      employeeCode,
      jobTitle,
      phone,
      address,
      status,
      departmentId: departmentId === "none" ? null : departmentId,
      jobRoleId: jobRoleId === "none" ? null : jobRoleId,
      joinedAt,
    });

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});

    try {
      await onSubmit({
        ...parsed.data,
        joinedAt: parsed.data.joinedAt ? `${parsed.data.joinedAt}T00:00:00.000Z` : null,
      });
    } catch {
      return;
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SafeDialogContent
        isDirty={isDirty}
        className="max-h-[92vh] overflow-y-auto sm:max-w-3xl"
      >
        <DialogHeader>
          <DialogTitle>Sửa hồ sơ thành viên</DialogTitle>
          <DialogDescription>
            Cập nhật hồ sơ nội bộ của thành viên. Quyền workspace và vai trò công việc là hai lớp
            khác nhau.
          </DialogDescription>
        </DialogHeader>

        {member ? (
          <div className="p-4 border rounded-2xl border-border/70 bg-muted/15">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <p className="font-medium">{member.name}</p>
                <p className="text-sm text-muted-foreground">{member.email}</p>
              </div>
              <Badge variant={member.role === "owner" ? "default" : "secondary"}>
                {formatWorkspaceRoleLabel(member.role)}
              </Badge>
            </div>
          </div>
        ) : null}

        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="member-avatar-url">URL ảnh đại diện</Label>
              <Input
                id="member-avatar-url"
                value={avatarUrl}
                onChange={(event) => setAvatarUrl(event.target.value)}
                placeholder="https://example.com/avatar.png"
              />
              {fieldErrors.avatarUrl ? (
                <p className="text-xs text-destructive">{fieldErrors.avatarUrl}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="member-status">Trạng thái nhân sự</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger id="member-status">
                  <SelectValue placeholder="Chọn trạng thái nhân sự" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Đang làm việc</SelectItem>
                  <SelectItem value="inactive">Ngưng hoạt động</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="member-code">Mã thành viên</Label>
              <Input
                id="member-code"
                value={memberCode}
                onChange={(event) => setMemberCode(event.target.value)}
                placeholder="TRV-MB-01"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="member-employee-code">Mã nhân viên</Label>
              <Input
                id="member-employee-code"
                value={employeeCode}
                onChange={(event) => setEmployeeCode(event.target.value)}
                placeholder="EMP-0001"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="member-job-title">Chức danh hiển thị</Label>
              <Input
                id="member-job-title"
                value={jobTitle}
                onChange={(event) => setJobTitle(event.target.value)}
                placeholder="Trưởng cửa hàng"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="member-joined-at">Ngày gia nhập</Label>
              <Input
                id="member-joined-at"
                type="date"
                value={joinedAt}
                onChange={(event) => setJoinedAt(event.target.value)}
              />
              {fieldErrors.joinedAt ? (
                <p className="text-xs text-destructive">{fieldErrors.joinedAt}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="member-department">Phòng ban</Label>
              <Select value={departmentId} onValueChange={setDepartmentId}>
                <SelectTrigger id="member-department">
                  <SelectValue placeholder="Chưa có phòng ban" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Chưa có phòng ban</SelectItem>
                  {sortedDepartments.map((department) => (
                    <SelectItem key={department.id} value={department.id}>
                      {department.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="member-job-role">Vai trò công việc</Label>
              <Select value={jobRoleId} onValueChange={setJobRoleId}>
                <SelectTrigger id="member-job-role">
                  <SelectValue placeholder="Chưa có vai trò công việc" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Chưa có vai trò công việc</SelectItem>
                  {sortedJobRoles.map((jobRole) => (
                    <SelectItem key={jobRole.id} value={jobRole.id}>
                      {jobRole.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="member-phone">Số điện thoại</Label>
              <Input
                id="member-phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="0901234567"
              />
              {fieldErrors.phone ? <p className="text-xs text-destructive">{fieldErrors.phone}</p> : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="member-address">Địa chỉ</Label>
              <Input
                id="member-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Địa chỉ liên hệ nội bộ"
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button disabled={isPending || !member} onClick={() => void handleSubmit()}>
            {isPending ? (
              <>
                <LoaderCircle className="mr-2 size-4 animate-spin" />
                Đang lưu...
              </>
            ) : (
              "Lưu hồ sơ"
            )}
          </Button>
        </DialogFooter>
      </SafeDialogContent>
    </Dialog>
  );
}
