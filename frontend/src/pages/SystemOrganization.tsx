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
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { PageHeader } from "@/components/page-header";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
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
import { mergeOrganizationMetadata, parseOrganizationMetadata } from "@/lib/system-metadata";
import { ConfirmActionDialog } from "@/features/system/components/ConfirmActionDialog";
import { DepartmentFormDialog } from "@/features/system/components/DepartmentFormDialog";
import { JobRoleFormDialog } from "@/features/system/components/JobRoleFormDialog";
import { WorkspaceMemberProfileDialog } from "@/features/system/components/WorkspaceMemberProfileDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
};

type DeactivateTarget = {
  type: "department" | "jobRole";
  id: string;
  name: string;
} | null;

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

function formatDateLabel(value: string | null | undefined) {
  if (!value) {
    return "-";
  }

  return new Date(value).toLocaleDateString();
}

function OrganizationSkeleton() {
  return (
    <div className="space-y-4 py-4">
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
      orderPrefix: metadata.orderPrefix,
      invoicePrefix: metadata.invoicePrefix,
    });
  }, [organization]);

  const members = membersQuery.data ?? [];
  const departments = departmentsQuery.data ?? [];
  const jobRoles = jobRolesQuery.data ?? [];
  const ownerCount = members.filter((item) => item.role === "owner").length;
  const memberCount = members.filter((item) => item.role === "member").length;

  const memberNameById = useMemo(
    () => new Map(members.map((item) => [item.memberId, item.name])),
    [members],
  );
  const departmentNameById = useMemo(
    () => new Map(departments.map((item) => [item.id, item.name])),
    [departments],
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
      toast.success("Organization updated");
      setFieldErrors({});
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to update organization");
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
      toast.success(variables.departmentId ? "Department updated" : "Department created");
      setDepartmentDialogOpen(false);
      setEditingDepartment(null);
      await invalidateWorkspaceQueries();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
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
      toast.success(variables.jobRoleId ? "Job role updated" : "Job role created");
      setJobRoleDialogOpen(false);
      setEditingJobRole(null);
      await invalidateWorkspaceQueries();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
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
      toast.success("Member profile updated");
      setMemberDialogOpen(false);
      setEditingMember(null);
      await queryClient.invalidateQueries({ queryKey: ["workspace-members", context?.organizationId] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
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
      toast.success(
        target.type === "department" ? "Department deactivated" : "Job role deactivated",
      );
      setDeactivateTarget(null);
      await invalidateWorkspaceQueries();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  if (isPending || accessPending || !organization) {
    return <OrganizationSkeleton />;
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

  if (availableTabs.length === 0) {
    return (
      <div className="space-y-4 py-4">
        <PageHeader
          eyebrow="System"
          title="Organization workspace"
          description="He thong role dang bat, nhung tai khoan nay chua duoc cap quyen xem module System."
        />
        <StatePanel
          tone="danger"
          title="Khong co quyen truy cap"
          message="Hay gan job role co quyen xem to chuc, thanh vien, phong ban hoac vai tro de su dung khu vuc nay."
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
      <div className="space-y-4 py-4">
        <PageHeader
          eyebrow="System"
          title="Organization workspace"
          description="Manage business identity, team structure, and workspace administration from one operational surface."
        />

        {!access?.isOwner ? (
          <Card className="border-border/70 bg-muted/15 shadow-sm shadow-black/[0.02]">
            <CardContent className="p-5 text-sm text-muted-foreground">
              Role hien tai duoc cap {access?.enabledPermissionCount ?? 0} quyen. Menu, page va
              action trong khu System se duoc mo theo dung bo quyen nay.
            </CardContent>
          </Card>
        ) : null}

        <Tabs defaultValue={availableTabs[0]} className="space-y-4">
          <TabsList>
            {canViewOrganization ? <TabsTrigger value="info">Thong tin</TabsTrigger> : null}
            {canViewMembers ? <TabsTrigger value="members">Thanh vien</TabsTrigger> : null}
            {canViewDepartments ? <TabsTrigger value="departments">Phong ban</TabsTrigger> : null}
            {canViewJobRoles ? <TabsTrigger value="roles">Vai tro & quyen</TabsTrigger> : null}
          </TabsList>

          {canViewOrganization ? (
            <TabsContent value="info" className="space-y-4">
            <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
              <CardHeader>
                <CardTitle className="text-base">Thong tin doanh nghiep</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org-name">Ten hien thi</Label>
                    <Input
                      id="org-name"
                      value={form.name}
                      onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                    />
                    {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-legal-name">Ten phap nhan</Label>
                    <Input
                      id="org-legal-name"
                      value={form.legalName}
                      onChange={(event) => setForm((current) => ({ ...current, legalName: event.target.value }))}
                      placeholder="Cong ty TNHH ..."
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org-code">Ma to chuc</Label>
                    <Input
                      id="org-code"
                      value={form.organizationCode}
                      onChange={(event) => setForm((current) => ({ ...current, organizationCode: event.target.value }))}
                      placeholder="TRV-HCM-01"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-tax-id">Ma so thue</Label>
                    <Input
                      id="org-tax-id"
                      value={form.taxId}
                      onChange={(event) => setForm((current) => ({ ...current, taxId: event.target.value }))}
                      placeholder="Ma so thue doanh nghiep"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-logo">Logo URL</Label>
                  <div className="flex gap-3">
                    <Input
                      id="org-logo"
                      value={form.logo}
                      onChange={(event) => setForm((current) => ({ ...current, logo: event.target.value }))}
                      placeholder="https://example.com/logo.png"
                    />
                    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
                      {form.logo ? (
                        <img src={form.logo} alt={form.name} className="size-full object-cover" />
                      ) : (
                        <ImageIcon className="size-5 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                  {fieldErrors.logo ? <p className="text-xs text-destructive">{fieldErrors.logo}</p> : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-cover-image">Cover image URL</Label>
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
                    <Label htmlFor="org-phone">So dien thoai</Label>
                    <Input
                      id="org-phone"
                      value={form.phone}
                      onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                      placeholder="So dien thoai lien he"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-email">Email</Label>
                    <Input
                      id="org-email"
                      value={form.email}
                      onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                      placeholder="Email lien he"
                    />
                    {fieldErrors.email ? <p className="text-xs text-destructive">{fieldErrors.email}</p> : null}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org-support-phone">Support phone</Label>
                    <Input
                      id="org-support-phone"
                      value={form.supportPhone}
                      onChange={(event) => setForm((current) => ({ ...current, supportPhone: event.target.value }))}
                      placeholder="Hotline cong khai"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-support-email">Support email</Label>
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
                  <Label htmlFor="org-address">Dia chi</Label>
                  <Input
                    id="org-address"
                    value={form.address}
                    onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                    placeholder="Dia chi doanh nghiep"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org-slug">Slug cong khai</Label>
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
                    <Label htmlFor="org-currency">Currency</Label>
                    <Input
                      id="org-currency"
                      value={form.currencyCode}
                      onChange={(event) => setForm((current) => ({ ...current, currencyCode: event.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-locale">Locale</Label>
                    <Input
                      id="org-locale"
                      value={form.locale}
                      onChange={(event) => setForm((current) => ({ ...current, locale: event.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-timezone">Timezone</Label>
                    <Input
                      id="org-timezone"
                      value={form.timezone}
                      onChange={(event) => setForm((current) => ({ ...current, timezone: event.target.value }))}
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="org-brand-color">Brand color</Label>
                    <Input
                      id="org-brand-color"
                      value={form.brandColor}
                      onChange={(event) => setForm((current) => ({ ...current, brandColor: event.target.value }))}
                      placeholder="#111827"
                    />
                    {fieldErrors.brandColor ? <p className="text-xs text-destructive">{fieldErrors.brandColor}</p> : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-order-prefix">Order prefix</Label>
                    <Input
                      id="org-order-prefix"
                      value={form.orderPrefix}
                      onChange={(event) => setForm((current) => ({ ...current, orderPrefix: event.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-invoice-prefix">Invoice prefix</Label>
                    <Input
                      id="org-invoice-prefix"
                      value={form.invoicePrefix}
                      onChange={(event) => setForm((current) => ({ ...current, invoicePrefix: event.target.value }))}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-storefront-headline">Storefront headline</Label>
                  <Input
                    id="org-storefront-headline"
                    value={form.storefrontHeadline}
                    onChange={(event) => setForm((current) => ({ ...current, storefrontHeadline: event.target.value }))}
                    placeholder="Thong diep ngan cho public ordering"
                  />
                </div>

                <div className="flex justify-end">
                  <Button onClick={onSave} disabled={updateMutation.isPending || !canUpdateOrganization}>
                    {updateMutation.isPending ? "Dang luu..." : "Luu thay doi"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          ) : null}

          {canViewMembers ? (
            <TabsContent value="members" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <StatCard icon={Building2} label="To chuc" value="1" hint="Workspace dang hoat dong" />
              <StatCard icon={ShieldCheck} label="Owners" value={String(ownerCount)} hint="Toan quyen trong workspace" />
              <StatCard icon={Users} label="Members" value={String(memberCount)} hint="Nhan su noi bo dang tham gia" />
            </div>

            <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base">Danh sach thanh vien</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Quan ly profile noi bo, phong ban, job role, va trang thai tham gia workspace.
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
                        <TableHead>Thanh vien</TableHead>
                        <TableHead>Phong ban</TableHead>
                        <TableHead>Chuc danh</TableHead>
                        <TableHead>Trang thai</TableHead>
                        <TableHead>Lien he</TableHead>
                        <TableHead>Vai tro</TableHead>
                        <TableHead>Ngay vao</TableHead>
                        <TableHead className="text-right">Khach hang</TableHead>
                        <TableHead className="text-right">Don hang</TableHead>
                        {canUpdateMembers ? <TableHead className="text-right">Tac vu</TableHead> : null}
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
                            <Badge variant={item.status === "active" ? "default" : "secondary"}>
                              {item.status ?? "active"}
                            </Badge>
                          </TableCell>
                          <TableCell>{item.phone ?? "-"}</TableCell>
                          <TableCell>
                            <Badge variant={item.role === "owner" ? "default" : "secondary"}>{item.role}</Badge>
                          </TableCell>
                          <TableCell>{formatDateLabel(item.joinedAt)}</TableCell>
                          <TableCell className="text-right">{item.assignedCustomerCount ?? 0}</TableCell>
                          <TableCell className="text-right">{item.assignedOrderCount ?? 0}</TableCell>
                          {canUpdateMembers ? (
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingMember(item);
                                  setMemberDialogOpen(true);
                                }}
                              >
                                <PencilLine className="mr-2 size-4" />
                                Sua
                              </Button>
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
                  <CardTitle className="text-base">Phong ban noi bo</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Cau truc hoa to chuc bang phong ban, cap cha, va nguoi phu trach.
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
                    Them phong ban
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
                        <TableHead>Phong ban</TableHead>
                        <TableHead>Ma</TableHead>
                        <TableHead>Phong ban cha</TableHead>
                        <TableHead>Quan ly</TableHead>
                        <TableHead>Trang thai</TableHead>
                        <TableHead>Cap nhat</TableHead>
                        {canEditDepartments || canDeleteDepartments ? (
                          <TableHead className="text-right">Tac vu</TableHead>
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
                              {department.isActive ? "active" : "inactive"}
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
                                    Sua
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
                                    Ngung dung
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
                  <CardTitle className="text-base">Vai tro cong viec</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Tick quyen nao thi role do se mo dung module va action tuong ung trong Trevo.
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
                    Them vai tro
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
                        <TableHead>Vai tro</TableHead>
                        <TableHead>Loai</TableHead>
                        <TableHead>Quyen bat</TableHead>
                        <TableHead>Trang thai</TableHead>
                        <TableHead>Mo ta</TableHead>
                        <TableHead>Cap nhat</TableHead>
                        {canEditJobRoles || canDeleteJobRoles ? (
                          <TableHead className="text-right">Tac vu</TableHead>
                        ) : null}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {jobRoles.map((role) => (
                        <TableRow key={role.id}>
                          <TableCell className="font-medium">{role.name}</TableCell>
                          <TableCell>
                            <Badge variant={role.isSystem ? "secondary" : "outline"}>
                              {role.isSystem ? "system" : "custom"}
                            </Badge>
                          </TableCell>
                          <TableCell>{role.enabledPermissionCount}</TableCell>
                          <TableCell>
                            <Badge variant={role.isActive ? "default" : "secondary"}>
                              {role.isActive ? "active" : "inactive"}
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
                                    Sua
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
                                    Ngung dung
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

            <Card className="border-border/70 bg-muted/15 shadow-sm shadow-black/[0.02]">
              <CardContent className="p-5 text-sm text-muted-foreground">
                Role dang hoat dong se mo khoa menu, page va action theo bo quyen da tick. Owner
                van la bypass toan quyen; member khong gan role se fallback ve bo quyen cu de tranh
                vo du lieu demo hien tai.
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
            ? "Ngung su dung phong ban?"
            : "Ngung su dung vai tro?"
        }
        description={
          deactivateTarget
            ? `Muc "${deactivateTarget.name}" se duoc danh dau inactive thay vi xoa khoi he thong.`
            : ""
        }
        confirmLabel="Xac nhan ngung dung"
        isPending={deactivateMutation.isPending}
        onConfirm={() => {
          if (!deactivateTarget) {
            return;
          }

          deactivateMutation.mutate(deactivateTarget);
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
          <div className="rounded-full bg-muted p-3">
            <Icon className="size-5" />
          </div>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
