export const workspacePermissionResources = [
  "organization",
  "member",
  "department",
  "jobRole",
  "category",
  "product",
  "stock",
  "customer",
  "order",
  "cashflow",
  "apiKey",
] as const;

export const workspacePermissionActions = ["view", "create", "update", "delete"] as const;

export type WorkspacePermissionResource = (typeof workspacePermissionResources)[number];
export type WorkspacePermissionAction = (typeof workspacePermissionActions)[number];
export type WorkspacePermissionMatrix = Record<
  WorkspacePermissionResource,
  Record<WorkspacePermissionAction, boolean>
>;

export type WorkspaceAccessSummary = {
  memberId: string;
  role: string;
  jobRoleId: string | null;
  jobRoleName: string | null;
  isOwner: boolean;
  source: "owner" | "jobRole" | "legacy";
  permissions: WorkspacePermissionMatrix;
  enabledPermissionCount: number;
};

export type WorkspacePermissionField = {
  resource: WorkspacePermissionResource;
  action: WorkspacePermissionAction;
  label: string;
  description?: string;
};

export type WorkspacePermissionGroup = {
  id: string;
  title: string;
  description: string;
  fields: WorkspacePermissionField[];
};

function createPermissionMatrix(factory: () => boolean) {
  return Object.fromEntries(
    workspacePermissionResources.map((resource) => [
      resource,
      Object.fromEntries(
        workspacePermissionActions.map((action) => [action, factory()])
      ),
    ])
  ) as WorkspacePermissionMatrix;
}

export function createEmptyWorkspacePermissionMatrix() {
  return createPermissionMatrix(() => false);
}

export function normalizeWorkspacePermissionMatrix(raw: unknown) {
  const normalized = createEmptyWorkspacePermissionMatrix();

  if (!raw || typeof raw !== "object") {
    return normalized;
  }

  for (const resource of workspacePermissionResources) {
    const resourceValue = (raw as Record<string, unknown>)[resource];
    if (!resourceValue || typeof resourceValue !== "object") {
      continue;
    }

    for (const action of workspacePermissionActions) {
      normalized[resource][action] = (resourceValue as Record<string, unknown>)[action] === true;
    }

    if (
      normalized[resource].create ||
      normalized[resource].update ||
      normalized[resource].delete
    ) {
      normalized[resource].view = true;
    }

    if (!normalized[resource].view) {
      normalized[resource].create = false;
      normalized[resource].update = false;
      normalized[resource].delete = false;
    }
  }

  return normalized;
}

export function hasWorkspacePermission(
  access: Pick<WorkspaceAccessSummary, "permissions"> | null | undefined,
  resource: WorkspacePermissionResource,
  action: WorkspacePermissionAction
) {
  return Boolean(access?.permissions[resource][action]);
}

export function countEnabledWorkspacePermissions(matrix: WorkspacePermissionMatrix) {
  return workspacePermissionResources.reduce(
    (total, resource) =>
      total +
      workspacePermissionActions.reduce(
        (resourceTotal, action) => resourceTotal + (matrix[resource][action] ? 1 : 0),
        0
      ),
    0
  );
}

export const workspacePermissionGroups: WorkspacePermissionGroup[] = [
  {
    id: "organization",
    title: "Quản lý tổ chức",
    description: "Thông tin và vận hành cấp workspace.",
    fields: [
      { resource: "organization", action: "view", label: "Xem thông tin tổ chức" },
      { resource: "organization", action: "update", label: "Cập nhật thông tin tổ chức" },
    ],
  },
  {
    id: "member",
    title: "Quản lý thành viên",
    description: "Hồ sơ và thành viên bên trong workspace.",
    fields: [
      { resource: "member", action: "view", label: "Xem thành viên" },
      { resource: "member", action: "update", label: "Cập nhật hồ sơ thành viên" },
    ],
  },
  {
    id: "structure",
    title: "Cơ cấu nội bộ",
    description: "Phòng ban và vai trò công việc.",
    fields: [
      { resource: "department", action: "view", label: "Xem phòng ban" },
      { resource: "department", action: "create", label: "Thêm phòng ban" },
      { resource: "department", action: "update", label: "Cập nhật phòng ban" },
      { resource: "department", action: "delete", label: "Ngưng dùng phòng ban" },
      { resource: "jobRole", action: "view", label: "Xem vai trò" },
      { resource: "jobRole", action: "create", label: "Thêm vai trò" },
      { resource: "jobRole", action: "update", label: "Cập nhật vai trò" },
      { resource: "jobRole", action: "delete", label: "Ngưng dùng vai trò" },
    ],
  },
  {
    id: "catalog",
    title: "Danh mục và sản phẩm",
    description: "Cấu trúc danh mục và sản phẩm bán hàng.",
    fields: [
      { resource: "category", action: "view", label: "Xem danh mục" },
      { resource: "category", action: "create", label: "Thêm danh mục" },
      { resource: "category", action: "update", label: "Cập nhật danh mục" },
      { resource: "category", action: "delete", label: "Xoá danh mục" },
      { resource: "product", action: "view", label: "Xem sản phẩm" },
      { resource: "product", action: "create", label: "Thêm sản phẩm" },
      { resource: "product", action: "update", label: "Cập nhật sản phẩm" },
      { resource: "product", action: "delete", label: "Xoá sản phẩm" },
    ],
  },
  {
    id: "operations",
    title: "Vận hành bán hàng",
    description: "Kho, khách hàng và đơn hàng.",
    fields: [
      { resource: "stock", action: "view", label: "Xem tồn kho" },
      { resource: "stock", action: "create", label: "Tạo giao dịch kho" },
      { resource: "customer", action: "view", label: "Xem khách hàng" },
      { resource: "customer", action: "create", label: "Thêm khách hàng" },
      { resource: "customer", action: "update", label: "Cập nhật khách hàng" },
      { resource: "customer", action: "delete", label: "Xoá khách hàng" },
      { resource: "order", action: "view", label: "Xem đơn hàng" },
      { resource: "order", action: "create", label: "Tạo đơn hàng" },
      { resource: "order", action: "update", label: "Cập nhật trạng thái đơn hàng" },
    ],
  },
  {
    id: "finance",
    title: "Tài chính và kết nối",
    description: "Dòng tiền và tích hợp API.",
    fields: [
      { resource: "cashflow", action: "view", label: "Xem dòng tiền" },
      { resource: "cashflow", action: "update", label: "Đồng bộ dòng tiền" },
      { resource: "apiKey", action: "view", label: "Xem API keys" },
      { resource: "apiKey", action: "create", label: "Tạo API key" },
      { resource: "apiKey", action: "update", label: "Thu hồi API key" },
    ],
  },
];
