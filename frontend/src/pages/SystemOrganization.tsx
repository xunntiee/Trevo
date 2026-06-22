import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  ImageIcon,
  PencilLine,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { authClient } from "@/lib/auth-client";
import { PageHeader } from "@/components/page-header";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import { runtimeApiBaseUrl } from "@/lib/runtime-base-url";
import {
  createWorkspaceDepartment,
  createWorkspaceJobRole,
  deleteWorkspaceDepartment,
  deleteWorkspaceJobRole,
  getApiErrorMessage,
  listWorkspaceDepartments,
  listWorkspaceJobRoles,
  listWorkspaceMembers,
  updateWorkspaceDepartment,
  updateWorkspaceJobRole,
  updateWorkspaceMemberProfile,
  type WorkspaceDepartment,
  type WorkspaceJobRole,
  type WorkspaceMember,
} from "@/lib/api-client";
import { organizationInfoFormSchema } from "@/lib/form-schemas";
import { formatDateOnly } from "@/lib/order-ui";
import {
  mergeOrganizationMetadata,
  normalizeStorefrontOrigins,
  parseOrganizationMetadata,
} from "@/lib/system-metadata";
import { ConfirmActionDialog } from "@/features/system/components/ConfirmActionDialog";
import { DepartmentFormDialog } from "@/features/system/components/DepartmentFormDialog";
import { JobRoleFormDialog } from "@/features/system/components/JobRoleFormDialog";
import { WorkspaceMemberProfileDialog } from "@/features/system/components/WorkspaceMemberProfileDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/state-panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type WorkspaceOrganization = {
  id: string;
  name: string;
  slug?: string | null;
  logo?: string | null;
  metadata?: unknown;
  invitations?: WorkspaceInvitation[];
};

type DeactivateTarget = {
  type: "department" | "jobRole";
  id: string;
  name: string;
} | null;

type WorkspaceInvitation = {
  id: string;
  email: string;
  role: string;
  departmentId?: string | null;
  jobRoleId?: string | null;
  status: "pending" | "accepted" | "rejected" | "canceled" | string;
  expiresAt?: string | Date | null;
  createdAt?: string | Date | null;
};

type RemoveMemberTarget = WorkspaceMember | null;

const organizationMembershipApi = authClient.organization as typeof authClient.organization & {
  removeMember: (input: {
    memberIdOrEmail: string;
    organizationId: string;
  }) => Promise<{ data?: unknown; error?: { message?: string } }>;
};

async function callOrganizationAuthEndpoint<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${runtimeApiBaseUrl}/api/auth${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      (payload &&
        typeof payload === "object" &&
        "message" in payload &&
        typeof payload.message === "string" &&
        payload.message) ||
      (payload &&
        typeof payload === "object" &&
        "error" in payload &&
        payload.error &&
        typeof payload.error === "object" &&
        "message" in payload.error &&
        typeof payload.error.message === "string" &&
        payload.error.message) ||
      `Request failed with status ${response.status}`;

    throw new Error(message);
  }

  return payload as T;
}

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

function formatDateLabel(value: string | Date | null | undefined) {
  if (!value) {
    return "-";
  }

  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "-";
  }

  return formatDateOnly(parsed);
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

function formatMemberStatusLabel(status: string | null | undefined) {
  switch (status ?? "active") {
    case "inactive":
      return "Ngưng hoạt động";
    case "probation":
      return "Thử việc";
    case "on-leave":
      return "Nghỉ phép";
    default:
      return "Đang làm việc";
  }
}

function formatInvitationStatus(status: string) {
  switch (status) {
    case "pending": return "Đang chờ";
    case "accepted": return "Đã chấp nhận";
    case "rejected": return "Đã từ chối";
    case "canceled": return "Đã hủy";
    default: return status;
  }
}

function OrganizationSkeleton() {
  return (
    <div className="py-4 space-y-4">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-[420px] rounded-2xl" />
    </div>
  );
}

export default function SystemOrganizationPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { access, can, isPending: accessPending } = useWorkspaceAccess();
  const { data: activeOrg } = authClient.useActiveOrganization();
  const { data: orgs } = authClient.useListOrganizations();
  const activeOrganization = activeOrg as WorkspaceOrganization | undefined;

  const organization = useMemo(
    () => ((activeOrg ?? orgs?.[0]) as WorkspaceOrganization | undefined),
    [activeOrg, orgs],
  );

  const canViewOrganization = can("organization", "view") || can("organization", "update");
  const canUpdateOrganization = can("organization", "update");
  const canViewMembers = can("member", "view") || can("member", "update");
  const canUpdateMembers = can("member", "update");
  const canViewDepartments =
    can("department", "view") ||
    can("department", "create") ||
    can("department", "update") ||
    can("department", "delete");
  const canCreateDepartments = can("department", "create");
  const canEditDepartments = can("department", "update");
  const canDeleteDepartments = can("department", "delete");
  const canViewJobRoles =
    can("jobRole", "view") ||
    can("jobRole", "create") ||
    can("jobRole", "update") ||
    can("jobRole", "delete");
  const canCreateJobRoles = can("jobRole", "create");
  const canEditJobRoles = can("jobRole", "update");
  const canDeleteJobRoles = can("jobRole", "delete");
  const availableTabs = [
    canViewOrganization ? "info" : null,
    canViewMembers ? "members" : null,
    canViewDepartments ? "departments" : null,
    canViewJobRoles ? "roles" : null,
  ].filter((value): value is "info" | "members" | "departments" | "roles" => Boolean(value));

  const membersQuery = useQuery({
    queryKey: ["workspace-members", context?.organizationId, "organization-page"],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listWorkspaceMembers(context);
    },
    enabled: Boolean(context && canViewMembers),
  });

  const departmentsQuery = useQuery({
    queryKey: ["workspace-departments", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listWorkspaceDepartments(context);
    },
    enabled: Boolean(context && (canViewDepartments || canUpdateMembers)),
  });

  const jobRolesQuery = useQuery({
    queryKey: ["workspace-job-roles", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listWorkspaceJobRoles(context);
    },
    enabled: Boolean(context && (canViewJobRoles || canUpdateMembers)),
  });

  const [form, setForm] = useState({
    name: "",
    slug: "",
    logo: "",
    legalName: "",
    organizationCode: "",
    taxId: "",
    phone: "",
    email: "",
    address: "",
    website: "",
    supportPhone: "",
    supportEmail: "",
    currencyCode: "VND",
    locale: "vi-VN",
    timezone: "Asia/Ho_Chi_Minh",
    coverImageUrl: "",
    brandColor: "",
    storefrontHeadline: "",
    publicStorefrontOrigins: "",
    orderPrefix: "OD",
    invoicePrefix: "INV",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [departmentDialogOpen, setDepartmentDialogOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<WorkspaceDepartment | null>(null);
  const [jobRoleDialogOpen, setJobRoleDialogOpen] = useState(false);
  const [editingJobRole, setEditingJobRole] = useState<WorkspaceJobRole | null>(null);
  const [memberDialogOpen, setMemberDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<WorkspaceMember | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget>(null);
  const [removeMemberTarget, setRemoveMemberTarget] = useState<RemoveMemberTarget>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"member" | "owner">("member");
  const [inviteDepartmentId, setInviteDepartmentId] = useState("none");
  const [inviteJobRoleId, setInviteJobRoleId] = useState("none");
  const [inviteError, setInviteError] = useState<string | null>(null);

  useEffect(() => {
    if (!organization) {
      return;
    }
    const metadata = parseOrganizationMetadata(organization.metadata);
    setForm({
      name: organization.name ?? "",
      slug: organization.slug ?? "",
      logo: organization.logo ?? "",
      legalName: metadata.legalName,
      organizationCode: metadata.organizationCode,
      taxId: metadata.taxId,
      phone: metadata.phone,
      email: metadata.email,
      address: metadata.address,
      website: metadata.website,
      supportPhone: metadata.supportPhone,
      supportEmail: metadata.supportEmail,
      currencyCode: metadata.currencyCode,
      locale: metadata.locale,
      timezone: metadata.timezone,
      coverImageUrl: metadata.coverImageUrl,
      brandColor: metadata.brandColor,
      storefrontHeadline: metadata.storefrontHeadline,
      publicStorefrontOrigins: metadata.publicStorefrontOrigins.join("\n"),
      orderPrefix: metadata.orderPrefix,
      invoicePrefix: metadata.invoicePrefix,
    });
  }, [organization]);

  const members = membersQuery.data ?? [];
  const departments = departmentsQuery.data ?? [];
  const jobRoles = jobRolesQuery.data ?? [];
  const selectableDepartments = useMemo(
    () => departments.filter((department) => department.isActive),
    [departments],
  );
  const selectableJobRoles = useMemo(
    () => jobRoles.filter((role) => role.isActive),
    [jobRoles],
  );
  const departmentNameById = useMemo(
    () => new Map(departments.map((department) => [department.id, department.name])),
    [departments],
  );
  const jobRoleNameById = useMemo(
    () => new Map(jobRoles.map((role) => [role.id, role.name])),
    [jobRoles],
  );
  const ownerCount = members.filter((item) => item.role === "owner").length;
  const memberCount = members.filter((item) => item.role === "member").length;
  const invitations = useMemo(
    () =>
      [...(activeOrganization?.invitations ?? [])].sort((left, right) => {
        const leftTime = left.createdAt ? new Date(left.createdAt).getTime() : 0;
        const rightTime = right.createdAt ? new Date(right.createdAt).getTime() : 0;
        return rightTime - leftTime;
      }),
    [activeOrganization?.invitations],
  );
  const pendingInvitations = useMemo(
    () => invitations.filter((item) => item.status === "pending"),
    [invitations],
  );
  const pendingInvitationCount = pendingInvitations.length;
  const canManageMemberLifecycle = canUpdateMembers && access?.isOwner === true;

  useEffect(() => {
    if (inviteRole === "owner") {
      setInviteDepartmentId("none");
      setInviteJobRoleId("none");
    }
  }, [inviteRole]);

  const memberNameById = useMemo(
    () => new Map(members.map((item) => [item.memberId, item.name])),
    [members],
  );

  async function invalidateWorkspaceQueries() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["workspace-members", context?.organizationId] }),
      queryClient.invalidateQueries({ queryKey: ["workspace-departments", context?.organizationId] }),
      queryClient.invalidateQueries({ queryKey: ["workspace-job-roles", context?.organizationId] }),
    ]);
  }

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!organization) {
        throw new Error("Missing organization context");
      }

      const { data, error } = await authClient.organization.update({
        organizationId: organization.id,
        data: {
          name: form.name.trim(),
          slug: form.slug.trim(),
          logo: form.logo.trim() || undefined,
          metadata: mergeOrganizationMetadata(organization.metadata, {
            legalName: form.legalName.trim(),
            organizationCode: form.organizationCode.trim(),
            taxId: form.taxId.trim(),
            phone: form.phone.trim(),
            email: form.email.trim(),
            address: form.address.trim(),
            website: form.website.trim(),
            supportPhone: form.supportPhone.trim(),
            supportEmail: form.supportEmail.trim(),
            currencyCode: form.currencyCode.trim(),
            locale: form.locale.trim(),
            timezone: form.timezone.trim(),
            coverImageUrl: form.coverImageUrl.trim(),
            brandColor: form.brandColor.trim(),
            storefrontHeadline: form.storefrontHeadline.trim(),
            publicStorefrontOrigins: normalizeStorefrontOrigins(
              form.publicStorefrontOrigins.split(/[\n,]+/).map((item) => item.trim()),
            ),
            orderPrefix: form.orderPrefix.trim(),
            invoicePrefix: form.invoicePrefix.trim(),
          }),
        },
      });

      if (error) {
        throw new Error(error.message || "Failed to update organization");
      }

      return data;
    },
    onSuccess: () => {
      showSuccess("Đã cập nhật tổ chức");
      setFieldErrors({});
    },
    onError: (error) => {
      showError(error instanceof Error ? error.message : "Failed to update organization");
    },
  });

  const saveDepartmentMutation = useMutation({
    mutationFn: async ({
      departmentId,
      payload,
    }: {
      departmentId?: string;
      payload: Parameters<typeof createWorkspaceDepartment>[1];
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return departmentId
        ? updateWorkspaceDepartment(context, departmentId, payload)
        : createWorkspaceDepartment(context, payload);
    },
    onSuccess: async (_, variables) => {
      showSuccess(variables.departmentId ? "Đã cập nhật phòng ban" : "Đã tạo phòng ban");
      setDepartmentDialogOpen(false);
      setEditingDepartment(null);
      await invalidateWorkspaceQueries();
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const saveJobRoleMutation = useMutation({
    mutationFn: async ({
      jobRoleId,
      payload,
    }: {
      jobRoleId?: string;
      payload: Parameters<typeof createWorkspaceJobRole>[1];
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return jobRoleId
        ? updateWorkspaceJobRole(context, jobRoleId, payload)
        : createWorkspaceJobRole(context, payload);
    },
    onSuccess: async (_, variables) => {
      showSuccess(variables.jobRoleId ? "Đã cập nhật vai trò" : "Đã tạo vai trò");
      setJobRoleDialogOpen(false);
      setEditingJobRole(null);
      await invalidateWorkspaceQueries();
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const saveMemberProfileMutation = useMutation({
    mutationFn: async ({
      memberId,
      payload,
    }: {
      memberId: string;
      payload: Parameters<typeof updateWorkspaceMemberProfile>[2];
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return updateWorkspaceMemberProfile(context, memberId, payload);
    },
    onSuccess: async () => {
      showSuccess("Đã cập nhật thành viên");
      setMemberDialogOpen(false);
      setEditingMember(null);
      await queryClient.invalidateQueries({ queryKey: ["workspace-members", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: async (target: NonNullable<DeactivateTarget>) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      if (target.type === "department") {
        return deleteWorkspaceDepartment(context, target.id);
      }

      return deleteWorkspaceJobRole(context, target.id);
    },
    onSuccess: async (_, target) => {
      showSuccess(
        target.type === "department" ? "Đã ngưng phòng ban" : "Đã ngưng vai trò",
      );
      setDeactivateTarget(null);
      await invalidateWorkspaceQueries();
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const inviteMemberMutation = useMutation({
    mutationFn: async () => {
      if (!organization) {
        throw new Error("Missing organization context");
      }

      const normalizedEmail = inviteEmail.trim().toLowerCase();
      if (!normalizedEmail) {
        throw new Error("Nhập email thành viên.");
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new Error("Email không hợp lệ.");
      }

      return callOrganizationAuthEndpoint<WorkspaceInvitation>("/organization/invite-member", {
        method: "POST",
        body: JSON.stringify({
          organizationId: organization.id,
          email: normalizedEmail,
          role: inviteRole,
          ...(inviteRole === "member" && inviteDepartmentId !== "none"
            ? { departmentId: inviteDepartmentId }
            : {}),
          ...(inviteRole === "member" && inviteJobRoleId !== "none"
            ? { jobRoleId: inviteJobRoleId }
            : {}),
        }),
      });
    },
    onSuccess: () => {
      showSuccess("Đã tạo lời mời thành viên");
      setInviteEmail("");
      setInviteRole("member");
      setInviteDepartmentId("none");
      setInviteJobRoleId("none");
      setInviteError(null);
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : "Failed to invite member";
      setInviteError(message);
      showError(message);
    },
  });

  const cancelInvitationMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      await callOrganizationAuthEndpoint<WorkspaceInvitation>("/organization/cancel-invitation", {
        method: "POST",
        body: JSON.stringify({ invitationId }),
      });
    },
    onSuccess: () => {
      showSuccess("Đã hủy lời mời");
    },
    onError: (error) => {
      showError(error instanceof Error ? error.message : "Failed to cancel invitation");
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (target: NonNullable<RemoveMemberTarget>) => {
      if (!organization) {
        throw new Error("Missing organization context");
      }

      const { error } = await organizationMembershipApi.removeMember({
        organizationId: organization.id,
        memberIdOrEmail: target.memberId,
      });

      if (error) {
        throw new Error(error.message || "Failed to remove member");
      }
    },
    onSuccess: async () => {
      showSuccess("Đã xóa thành viên khỏi workspace");
      setRemoveMemberTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["workspace-members", context?.organizationId] });
    },
    onError: (error) => {
      showError(error instanceof Error ? error.message : "Failed to remove member");
    },
  });

  if (isPending || accessPending || !organization) {
    return <OrganizationSkeleton />;
  }

  if (!context) {
    return (
      <div className="p-6 border rounded-xl border-border bg-card">
        <p className="text-sm text-destructive">
          Thiếu ngữ cảnh không gian làm việc. Vui lòng chọn tổ chức trước.
        </p>
      </div>
    );
  }

  if (availableTabs.length === 0) {
    return (
      <div className="py-4 space-y-4">
        <PageHeader
          eyebrow="Quản trị"
          title="Không gian làm việc"
          description="Hệ thống vai trò đang hoạt động, nhưng tài khoản này chưa được cấp quyền xem mục Hệ thống."
        />
        <StatePanel
          tone="danger"
          title="Không có quyền truy cập"
          message="Hãy gán vai trò có quyền xem tổ chức, thành viên, phòng ban hoặc vai trò để sử dụng khu vực này."
        />
      </div>
    );
  }

  const onSave = () => {
    const parsed = organizationInfoFormSchema.safeParse(form);
    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    updateMutation.mutate();
  };

  return (
    <>
      <div className="py-4 space-y-4">
        <PageHeader
          eyebrow="Quản trị"
          title="Không gian làm việc"
          description="Quản lý thông tin doanh nghiệp, cơ cấu tổ chức và vận hành không gian làm việc tại một nơi."
        />

        {!access?.isOwner ? (
          <Card className="border-border/70 bg-muted/15 shadow-sm shadow-black/[0.02]">
            <CardContent className="p-5 text-sm text-muted-foreground">
              Vai trò hiện tại được cấp {access?.enabledPermissionCount ?? 0} quyền. Menu, trang và
              chức năng trong khu vực Hệ thống sẽ được mở theo đúng bộ quyền này.
            </CardContent>
          </Card>
        ) : null}

        <Tabs defaultValue={availableTabs[0]} className="space-y-4">
          <TabsList>
            {canViewOrganization ? <TabsTrigger value="info">Thông tin</TabsTrigger> : null}
            {canViewMembers ? <TabsTrigger value="members">Thành viên</TabsTrigger> : null}
            {canViewDepartments ? <TabsTrigger value="departments">Phòng ban</TabsTrigger> : null}
            {canViewJobRoles ? <TabsTrigger value="roles">Vai trò & quyền</TabsTrigger> : null}
          </TabsList>

          {canViewOrganization ? (
            <TabsContent value="info" className="space-y-4">
            <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
              <CardHeader>
                <CardTitle className="text-base">Thông tin doanh nghiệp</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org-name">Tên hiển thị</Label>
                    <Input
                      id="org-name"
                      value={form.name}
                      onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                    />
                    {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-legal-name">Tên pháp nhân</Label>
                    <Input
                      id="org-legal-name"
                      value={form.legalName}
                      onChange={(event) => setForm((current) => ({ ...current, legalName: event.target.value }))}
                      placeholder="Công ty TNHH ..."
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org-code">Mã tổ chức</Label>
                    <Input
                      id="org-code"
                      value={form.organizationCode}
                      onChange={(event) => setForm((current) => ({ ...current, organizationCode: event.target.value }))}
                      placeholder="TRV-HCM-01"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-tax-id">Mã số thuế</Label>
                    <Input
                      id="org-tax-id"
                      value={form.taxId}
                      onChange={(event) => setForm((current) => ({ ...current, taxId: event.target.value }))}
                      placeholder="Mã số thuế doanh nghiệp"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-logo">URL logo</Label>
                  <div className="flex gap-3">
                    <Input
                      id="org-logo"
                      value={form.logo}
                      onChange={(event) => setForm((current) => ({ ...current, logo: event.target.value }))}
                      placeholder="https://example.com/logo.png"
                    />
                    <div className="flex items-center justify-center overflow-hidden border size-12 shrink-0 rounded-xl bg-muted">
                      {form.logo ? (
                        <img src={form.logo} alt={form.name} className="object-cover size-full" />
                      ) : (
                        <ImageIcon className="size-5 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                  {fieldErrors.logo ? <p className="text-xs text-destructive">{fieldErrors.logo}</p> : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-cover-image">URL ảnh bìa</Label>
                  <Input
                    id="org-cover-image"
                    value={form.coverImageUrl}
                    onChange={(event) => setForm((current) => ({ ...current, coverImageUrl: event.target.value }))}
                    placeholder="https://example.com/workspace-cover.png"
                  />
                  {fieldErrors.coverImageUrl ? <p className="text-xs text-destructive">{fieldErrors.coverImageUrl}</p> : null}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org-phone">Số điện thoại</Label>
                    <Input
                      id="org-phone"
                      value={form.phone}
                      onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                      placeholder="Số điện thoại liên hệ"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-email">Email</Label>
                    <Input
                      id="org-email"
                      value={form.email}
                      onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                      placeholder="Email liên hệ"
                    />
                    {fieldErrors.email ? <p className="text-xs text-destructive">{fieldErrors.email}</p> : null}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org-support-phone">Hotline hỗ trợ</Label>
                    <Input
                      id="org-support-phone"
                      value={form.supportPhone}
                      onChange={(event) => setForm((current) => ({ ...current, supportPhone: event.target.value }))}
                      placeholder="Hotline công khai"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-support-email">Email hỗ trợ</Label>
                    <Input
                      id="org-support-email"
                      value={form.supportEmail}
                      onChange={(event) => setForm((current) => ({ ...current, supportEmail: event.target.value }))}
                      placeholder="support@company.vn"
                    />
                    {fieldErrors.supportEmail ? <p className="text-xs text-destructive">{fieldErrors.supportEmail}</p> : null}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-address">Địa chỉ</Label>
                  <Input
                    id="org-address"
                    value={form.address}
                    onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                    placeholder="Địa chỉ doanh nghiệp"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org-slug">Slug công khai</Label>
                    <Input
                      id="org-slug"
                      value={form.slug}
                      onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))}
                      placeholder="trevo-demo"
                    />
                    {fieldErrors.slug ? <p className="text-xs text-destructive">{fieldErrors.slug}</p> : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-website">Website</Label>
                    <Input
                      id="org-website"
                      value={form.website}
                      onChange={(event) => setForm((current) => ({ ...current, website: event.target.value }))}
                      placeholder="https://example.com"
                    />
                    {fieldErrors.website ? <p className="text-xs text-destructive">{fieldErrors.website}</p> : null}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="org-currency">Đơn vị tiền tệ</Label>
                    <Input
                      id="org-currency"
                      value={form.currencyCode}
                      onChange={(event) => setForm((current) => ({ ...current, currencyCode: event.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-locale">Ngôn ngữ</Label>
                    <Input
                      id="org-locale"
                      value={form.locale}
                      onChange={(event) => setForm((current) => ({ ...current, locale: event.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-timezone">Múi giờ</Label>
                    <Input
                      id="org-timezone"
                      value={form.timezone}
                      onChange={(event) => setForm((current) => ({ ...current, timezone: event.target.value }))}
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="org-brand-color">Màu thương hiệu</Label>
                    <Input
                      id="org-brand-color"
                      value={form.brandColor}
                      onChange={(event) => setForm((current) => ({ ...current, brandColor: event.target.value }))}
                      placeholder="#111827"
                    />
                    {fieldErrors.brandColor ? <p className="text-xs text-destructive">{fieldErrors.brandColor}</p> : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-order-prefix">Tiền tố đơn hàng</Label>
                    <Input
                      id="org-order-prefix"
                      value={form.orderPrefix}
                      onChange={(event) => setForm((current) => ({ ...current, orderPrefix: event.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-invoice-prefix">Tiền tố hóa đơn</Label>
                    <Input
                      id="org-invoice-prefix"
                      value={form.invoicePrefix}
                      onChange={(event) => setForm((current) => ({ ...current, invoicePrefix: event.target.value }))}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-storefront-headline">Tiêu đề cửa hàng</Label>
                  <Input
                    id="org-storefront-headline"
                    value={form.storefrontHeadline}
                    onChange={(event) => setForm((current) => ({ ...current, storefrontHeadline: event.target.value }))}
                    placeholder="Thông điệp ngắn cho trang đặt hàng công khai"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-public-storefront-origins">
                    Origin storefront công khai
                  </Label>
                  <Textarea
                    id="org-public-storefront-origins"
                    value={form.publicStorefrontOrigins}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        publicStorefrontOrigins: event.target.value,
                      }))
                    }
                    placeholder={"https://tea-station.example.com\nhttp://localhost:3000"}
                    rows={4}
                  />
                  <p className="text-xs text-muted-foreground">
                    Mỗi dòng hoặc mỗi mục phân tách bằng dấu phẩy là một origin hợp lệ cho frontend
                    public được phép gọi API công khai của org này.
                  </p>
                  {fieldErrors.publicStorefrontOrigins ? (
                    <p className="text-xs text-destructive">{fieldErrors.publicStorefrontOrigins}</p>
                  ) : null}
                </div>

                <div className="flex justify-end">
                  <Button onClick={onSave} disabled={updateMutation.isPending || !canUpdateOrganization}>
                    {updateMutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          ) : null}

          {canViewMembers ? (
            <TabsContent value="members" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <StatCard icon={Building2} label="Tổ chức" value="1" hint="Không gian làm việc đang hoạt động" />
              <StatCard icon={ShieldCheck} label="Chủ sở hữu" value={String(ownerCount)} hint="Toàn quyền trong tổ chức" />
              <StatCard icon={Users} label="Thành viên" value={String(memberCount)} hint="Nhân sự nội bộ đang tham gia" />
            </div>

            <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base">Lời mời đang chờ</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Theo dõi các lời mời tham gia workspace và thu hồi lời mời chưa được chấp nhận.
                  </p>
                </div>
                <Badge variant="outline">{pendingInvitationCount} đang chờ</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                {canManageMemberLifecycle ? (
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_180px_220px_240px_auto]">
                    <div className="space-y-2">
                      <Label htmlFor="invite-email">Email thành viên</Label>
                      <Input
                        id="invite-email"
                        value={inviteEmail}
                        onChange={(event) => {
                          setInviteEmail(event.target.value);
                          if (inviteError) {
                            setInviteError(null);
                          }
                        }}
                        placeholder="member@company.vn"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="invite-role">Quyền workspace</Label>
                      <Select
                        value={inviteRole}
                        onValueChange={(value: "member" | "owner") => setInviteRole(value)}
                      >
                        <SelectTrigger id="invite-role">
                          <SelectValue placeholder="Chọn vai trò" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="member">Thành viên</SelectItem>
                          <SelectItem value="owner">Chủ sở hữu</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="invite-department">Phòng ban ban đầu</Label>
                      <Select
                        value={inviteDepartmentId}
                        onValueChange={setInviteDepartmentId}
                        disabled={inviteRole === "owner"}
                      >
                        <SelectTrigger id="invite-department">
                          <SelectValue placeholder="Chọn phòng ban" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Chưa gán</SelectItem>
                          {selectableDepartments.map((department) => (
                            <SelectItem key={department.id} value={department.id}>
                              {department.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="invite-job-role">Vai trò công việc ban đầu</Label>
                      <Select
                        value={inviteJobRoleId}
                        onValueChange={setInviteJobRoleId}
                        disabled={inviteRole === "owner"}
                      >
                        <SelectTrigger id="invite-job-role">
                          <SelectValue placeholder="Chọn vai trò công việc" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Chưa gán</SelectItem>
                          {selectableJobRoles.map((role) => (
                            <SelectItem key={role.id} value={role.id}>
                              {role.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-end">
                      <Button
                        className="w-full md:w-auto"
                        disabled={inviteMemberMutation.isPending}
                        onClick={() => inviteMemberMutation.mutate()}
                      >
                        <Plus className="mr-2 size-4" />
                        {inviteMemberMutation.isPending ? "Đang gửi..." : "Mời thành viên"}
                      </Button>
                    </div>
                  </div>
                ) : null}

                {canManageMemberLifecycle && inviteRole === "owner" ? (
                  <p className="text-xs text-muted-foreground">
                    Lời mời owner sẽ vào workspace với toàn quyền, nên không gán phòng ban hoặc vai trò công việc ban đầu.
                  </p>
                ) : null}

                {inviteError ? <p className="text-sm text-destructive">{inviteError}</p> : null}

                {pendingInvitations.length === 0 ? (
                  <div className="p-4 text-sm border border-dashed rounded-xl text-muted-foreground">
                    Chưa có lời mời nào được tạo cho workspace này.
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Email</TableHead>
                        <TableHead>Quyền workspace</TableHead>
                        <TableHead>Phòng ban</TableHead>
                        <TableHead>Vai trò công việc</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Tạo lúc</TableHead>
                        <TableHead>Hết hạn</TableHead>
                        {canManageMemberLifecycle ? <TableHead className="text-right">Thao tác</TableHead> : null}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingInvitations.map((invitation) => (
                        <TableRow key={invitation.id}>
                          <TableCell className="font-medium">{invitation.email}</TableCell>
                          <TableCell>
                            <Badge variant={invitation.role === "owner" ? "default" : "secondary"}>
                              {formatWorkspaceRoleLabel(invitation.role)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {invitation.departmentId
                              ? (departmentNameById.get(invitation.departmentId) ?? "Phòng ban đã xoá")
                              : "-"}
                          </TableCell>
                          <TableCell>
                            {invitation.jobRoleId
                              ? (jobRoleNameById.get(invitation.jobRoleId) ?? "Vai trò đã xoá")
                              : "-"}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{formatInvitationStatus(invitation.status)}</Badge>
                          </TableCell>
                          <TableCell>{formatDateLabel(invitation.createdAt)}</TableCell>
                          <TableCell>{formatDateLabel(invitation.expiresAt)}</TableCell>
                          {canManageMemberLifecycle ? (
                            <TableCell className="text-right">
                              {invitation.status === "pending" ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                  disabled={cancelInvitationMutation.isPending}
                                  onClick={() => cancelInvitationMutation.mutate(invitation.id)}
                                >
                                  <Trash2 className="mr-2 size-4" />
                                  Thu hồi
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground">Đã khóa</span>
                              )}
                            </TableCell>
                          ) : null}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base">Danh sách thành viên</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Quản lý hồ sơ nội bộ, phòng ban, vai trò và trạng thái tham gia.
                  </p>
                </div>
              </CardHeader>
              <CardContent>
                {membersQuery.isError ? (
                  <p className="text-sm text-destructive">{getApiErrorMessage(membersQuery.error)}</p>
                ) : membersQuery.isLoading ? (
                  <Skeleton className="h-72 rounded-2xl" />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Thành viên</TableHead>
                        <TableHead>Phòng ban</TableHead>
                        <TableHead>Chức danh</TableHead>
                        <TableHead>Trạng thái nhân sự</TableHead>
                        <TableHead>Liên hệ</TableHead>
                        <TableHead>Quyền workspace</TableHead>
                        <TableHead>Ngày vào</TableHead>
                        <TableHead className="text-right">Khách hàng</TableHead>
                        <TableHead className="text-right">Đơn hàng</TableHead>
                        {canUpdateMembers ? <TableHead className="text-right">Thao tác</TableHead> : null}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {members.map((item) => (
                        <TableRow key={item.memberId}>
                          <TableCell>
                            <div className="space-y-1">
                              <p className="font-medium">{item.name}</p>
                              <p className="text-sm text-muted-foreground">{item.email}</p>
                              {item.memberCode ? (
                                <p className="text-xs text-muted-foreground">{item.memberCode}</p>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell>{item.departmentName ?? "-"}</TableCell>
                          <TableCell>{item.jobTitle ?? item.jobRoleName ?? "-"}</TableCell>
                          <TableCell>
                            <Badge variant={(item.status ?? "active") === "active" ? "default" : "secondary"}>
                              {formatMemberStatusLabel(item.status)}
                            </Badge>
                          </TableCell>
                          <TableCell>{item.phone ?? "-"}</TableCell>
                          <TableCell>
                            <Badge variant={item.role === "owner" ? "default" : "secondary"}>
                              {formatWorkspaceRoleLabel(item.role)}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatDateLabel(item.joinedAt)}</TableCell>
                          <TableCell className="text-right">{item.assignedCustomerCount ?? 0}</TableCell>
                          <TableCell className="text-right">{item.assignedOrderCount ?? 0}</TableCell>
                          {canUpdateMembers ? (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEditingMember(item);
                                    setMemberDialogOpen(true);
                                  }}
                                >
                                  <PencilLine className="mr-2 size-4" />
                                  Sửa
                                </Button>
                                {canManageMemberLifecycle && item.userId !== context.userId ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive hover:text-destructive"
                                    disabled={
                                      removeMemberMutation.isPending ||
                                      (item.role === "owner" && ownerCount <= 1)
                                    }
                                    onClick={() => setRemoveMemberTarget(item)}
                                  >
                                    <Trash2 className="mr-2 size-4" />
                                    Xóa
                                  </Button>
                                ) : null}
                              </div>
                            </TableCell>
                          ) : null}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          ) : null}

          {canViewDepartments ? (
            <TabsContent value="departments" className="space-y-4">
            <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base">Phòng ban nội bộ</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Cấu trúc hóa tổ chức bằng phòng ban, cấp cha và người phụ trách.
                  </p>
                </div>
                {canCreateDepartments ? (
                  <Button
                    onClick={() => {
                      setEditingDepartment(null);
                      setDepartmentDialogOpen(true);
                    }}
                  >
                    <Plus className="mr-2 size-4" />
                    Thêm phòng ban
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent>
                {departmentsQuery.isError ? (
                  <p className="text-sm text-destructive">{getApiErrorMessage(departmentsQuery.error)}</p>
                ) : departmentsQuery.isLoading ? (
                  <Skeleton className="h-60 rounded-2xl" />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Phòng ban</TableHead>
                        <TableHead>Mã</TableHead>
                        <TableHead>Phòng ban cha</TableHead>
                        <TableHead>Quản lý</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Cập nhật</TableHead>
                        {canEditDepartments || canDeleteDepartments ? (
                          <TableHead className="text-right">Thao tác</TableHead>
                        ) : null}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {departments.map((department) => (
                        <TableRow key={department.id}>
                          <TableCell>
                            <div className="space-y-1">
                              <p className="font-medium">{department.name}</p>
                              <p className="text-sm text-muted-foreground">{department.description ?? "-"}</p>
                            </div>
                          </TableCell>
                          <TableCell>{department.code ?? "-"}</TableCell>
                          <TableCell>
                            {department.parentDepartmentId
                              ? departmentNameById.get(department.parentDepartmentId) ?? "-"
                              : "-"}
                          </TableCell>
                          <TableCell>
                            {department.managerMemberId
                              ? memberNameById.get(department.managerMemberId) ?? "-"
                              : "-"}
                          </TableCell>
                          <TableCell>
                            <Badge variant={department.isActive ? "default" : "secondary"}>
                              {department.isActive ? "Hoạt động" : "Ngưng hoạt động"}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatDateLabel(department.updatedAt)}</TableCell>
                          {canEditDepartments || canDeleteDepartments ? (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                {canEditDepartments ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setEditingDepartment(department);
                                      setDepartmentDialogOpen(true);
                                    }}
                                  >
                                    <PencilLine className="mr-2 size-4" />
                                    Sửa
                                  </Button>
                                ) : null}
                                {canDeleteDepartments ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive hover:text-destructive"
                                    disabled={!department.isActive || deactivateMutation.isPending}
                                    onClick={() =>
                                      setDeactivateTarget({
                                        type: "department",
                                        id: department.id,
                                        name: department.name,
                                      })
                                    }
                                  >
                                    <Trash2 className="mr-2 size-4" />
                                    Ngưng dùng
                                  </Button>
                                ) : null}
                              </div>
                            </TableCell>
                          ) : null}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          ) : null}

          {canViewJobRoles ? (
            <TabsContent value="roles" className="space-y-4">
            <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base">Vai trò công việc</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Bật quyền nào thì vai trò đó sẽ mở đúng module và chức năng tương ứng trong Trevo.
                  </p>
                </div>
                {canCreateJobRoles ? (
                  <Button
                    onClick={() => {
                      setEditingJobRole(null);
                      setJobRoleDialogOpen(true);
                    }}
                  >
                    <Plus className="mr-2 size-4" />
                    Thêm vai trò
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent>
                {jobRolesQuery.isError ? (
                  <p className="text-sm text-destructive">{getApiErrorMessage(jobRolesQuery.error)}</p>
                ) : jobRolesQuery.isLoading ? (
                  <Skeleton className="h-60 rounded-2xl" />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Vai trò</TableHead>
                        <TableHead>Loại</TableHead>
                        <TableHead>Quyền bật</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Mô tả</TableHead>
                        <TableHead>Cập nhật</TableHead>
                        {canEditJobRoles || canDeleteJobRoles ? (
                          <TableHead className="text-right">Thao tác</TableHead>
                        ) : null}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {jobRoles.map((role) => (
                        <TableRow key={role.id}>
                          <TableCell className="font-medium">{role.name}</TableCell>
                          <TableCell>
                            <Badge variant={role.isSystem ? "secondary" : "outline"}>
                              {role.isSystem ? "Hệ thống" : "Tùy chỉnh"}
                            </Badge>
                          </TableCell>
                          <TableCell>{role.enabledPermissionCount}</TableCell>
                          <TableCell>
                            <Badge variant={role.isActive ? "default" : "secondary"}>
                              {role.isActive ? "Hoạt động" : "Ngưng hoạt động"}
                            </Badge>
                          </TableCell>
                          <TableCell>{role.description ?? "-"}</TableCell>
                          <TableCell>{formatDateLabel(role.updatedAt)}</TableCell>
                          {canEditJobRoles || canDeleteJobRoles ? (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                {canEditJobRoles ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setEditingJobRole(role);
                                      setJobRoleDialogOpen(true);
                                    }}
                                  >
                                    <PencilLine className="mr-2 size-4" />
                                    Sửa
                                  </Button>
                                ) : null}
                                {canDeleteJobRoles ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive hover:text-destructive"
                                    disabled={!role.isActive || deactivateMutation.isPending}
                                    onClick={() =>
                                      setDeactivateTarget({
                                        type: "jobRole",
                                        id: role.id,
                                        name: role.name,
                                      })
                                    }
                                  >
                                    <Trash2 className="mr-2 size-4" />
                                    Ngưng dùng
                                  </Button>
                                ) : null}
                              </div>
                            </TableCell>
                          ) : null}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

          </TabsContent>
          ) : null}
        </Tabs>
      </div>

      <DepartmentFormDialog
        open={departmentDialogOpen}
        onOpenChange={(open) => {
          setDepartmentDialogOpen(open);
          if (!open) {
            setEditingDepartment(null);
          }
        }}
        department={editingDepartment}
        departments={departments}
        members={members}
        isPending={saveDepartmentMutation.isPending}
        onSubmit={async (values) => {
          await saveDepartmentMutation.mutateAsync({
            departmentId: editingDepartment?.id,
            payload: values,
          });
        }}
      />

      <JobRoleFormDialog
        open={jobRoleDialogOpen}
        onOpenChange={(open) => {
          setJobRoleDialogOpen(open);
          if (!open) {
            setEditingJobRole(null);
          }
        }}
        jobRole={editingJobRole}
        isPending={saveJobRoleMutation.isPending}
        onSubmit={async (values) => {
          await saveJobRoleMutation.mutateAsync({
            jobRoleId: editingJobRole?.id,
            payload: values,
          });
        }}
      />

      <WorkspaceMemberProfileDialog
        open={memberDialogOpen}
        onOpenChange={(open) => {
          setMemberDialogOpen(open);
          if (!open) {
            setEditingMember(null);
          }
        }}
        member={editingMember}
        departments={departments}
        jobRoles={jobRoles}
        isPending={saveMemberProfileMutation.isPending}
        onSubmit={async (values) => {
          if (!editingMember) {
            return;
          }

          await saveMemberProfileMutation.mutateAsync({
            memberId: editingMember.memberId,
            payload: values,
          });
        }}
      />

      <ConfirmActionDialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeactivateTarget(null);
          }
        }}
        title={
          deactivateTarget?.type === "department"
            ? "Ngưng sử dụng phòng ban?"
            : "Ngưng sử dụng vai trò?"
        }
        description={
          deactivateTarget
            ? `Mục "${deactivateTarget.name}" sẽ được đánh dấu ngưng hoạt động thay vì xóa khỏi hệ thống.`
            : ""
        }
        confirmLabel="Xác nhận ngưng dùng"
        isPending={deactivateMutation.isPending}
        onConfirm={() => {
          if (!deactivateTarget) {
            return;
          }

          deactivateMutation.mutate(deactivateTarget);
        }}
      />

      <ConfirmActionDialog
        open={Boolean(removeMemberTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRemoveMemberTarget(null);
          }
        }}
        title="Xóa thành viên khỏi workspace?"
        description={
          removeMemberTarget
            ? `Thành viên "${removeMemberTarget.name}" sẽ mất quyền truy cập vào workspace hiện tại.`
            : ""
        }
        confirmLabel="Xác nhận xóa"
        isPending={removeMemberMutation.isPending}
        onConfirm={() => {
          if (!removeMemberTarget) {
            return;
          }

          removeMemberMutation.mutate(removeMemberTarget);
        }}
      />
    </>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Building2;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-2 text-3xl font-semibold">{value}</p>
          </div>
          <div className="p-3 rounded-full bg-muted">
            <Icon className="size-5" />
          </div>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
