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
    title: "Quan ly to chuc",
    description: "Thong tin va van hanh cap workspace.",
    fields: [
      { resource: "organization", action: "view", label: "Xem thong tin to chuc" },
      { resource: "organization", action: "update", label: "Cap nhat thong tin to chuc" },
    ],
  },
  {
    id: "member",
    title: "Quan ly thanh vien",
    description: "Ho so va thanh vien ben trong workspace.",
    fields: [
      { resource: "member", action: "view", label: "Xem thanh vien" },
      { resource: "member", action: "update", label: "Cap nhat ho so thanh vien" },
    ],
  },
  {
    id: "structure",
    title: "Co cau noi bo",
    description: "Phong ban va vai tro cong viec.",
    fields: [
      { resource: "department", action: "view", label: "Xem phong ban" },
      { resource: "department", action: "create", label: "Them phong ban" },
      { resource: "department", action: "update", label: "Cap nhat phong ban" },
      { resource: "department", action: "delete", label: "Ngung dung phong ban" },
      { resource: "jobRole", action: "view", label: "Xem vai tro" },
      { resource: "jobRole", action: "create", label: "Them vai tro" },
      { resource: "jobRole", action: "update", label: "Cap nhat vai tro" },
      { resource: "jobRole", action: "delete", label: "Ngung dung vai tro" },
    ],
  },
  {
    id: "catalog",
    title: "Danh muc va san pham",
    description: "Cau truc catalog va san pham ban hang.",
    fields: [
      { resource: "category", action: "view", label: "Xem danh muc" },
      { resource: "category", action: "create", label: "Them danh muc" },
      { resource: "category", action: "update", label: "Cap nhat danh muc" },
      { resource: "category", action: "delete", label: "Xoa danh muc" },
      { resource: "product", action: "view", label: "Xem san pham" },
      { resource: "product", action: "create", label: "Them san pham" },
      { resource: "product", action: "update", label: "Cap nhat san pham" },
      { resource: "product", action: "delete", label: "Xoa san pham" },
    ],
  },
  {
    id: "operations",
    title: "Van hanh ban hang",
    description: "Kho, khach hang va don hang.",
    fields: [
      { resource: "stock", action: "view", label: "Xem ton kho" },
      { resource: "stock", action: "create", label: "Tao giao dich kho" },
      { resource: "customer", action: "view", label: "Xem khach hang" },
      { resource: "customer", action: "create", label: "Them khach hang" },
      { resource: "customer", action: "update", label: "Cap nhat khach hang" },
      { resource: "customer", action: "delete", label: "Xoa khach hang" },
      { resource: "order", action: "view", label: "Xem don hang" },
      { resource: "order", action: "create", label: "Tao don hang" },
      { resource: "order", action: "update", label: "Cap nhat trang thai don hang" },
    ],
  },
  {
    id: "finance",
    title: "Tai chinh va ket noi",
    description: "Dong tien va API integrations.",
    fields: [
      { resource: "cashflow", action: "view", label: "Xem dong tien" },
      { resource: "cashflow", action: "update", label: "Dong bo dong tien" },
      { resource: "apiKey", action: "view", label: "Xem API keys" },
      { resource: "apiKey", action: "create", label: "Tao API key" },
      { resource: "apiKey", action: "update", label: "Thu hoi API key" },
    ],
  },
];
