export const permissionResources = [
  "organization",
  "member",
  "department",
  "jobRole",
  "category",
  "product",
  "supplier",
  "promotion",
  "stock",
  "purchaseOrder",
  "customer",
  "order",
  "cashflow",
  "apiKey",
] as const;

export const permissionActions = ["view", "create", "update", "delete"] as const;

export type PermissionResource = (typeof permissionResources)[number];
export type PermissionAction = (typeof permissionActions)[number];
export type AccessScope = "all" | "own";
export type StoredPermissionMatrix = Record<
  PermissionResource,
  Record<PermissionAction, boolean>
>;
export type ScopedPermissionMatrix = Record<
  PermissionResource,
  Record<PermissionAction, AccessScope | null>
>;

function buildMatrix<T>(factory: (resource: PermissionResource, action: PermissionAction) => T) {
  return Object.fromEntries(
    permissionResources.map((resource) => [
      resource,
      Object.fromEntries(
        permissionActions.map((action) => [action, factory(resource, action)])
      ),
    ])
  ) as Record<PermissionResource, Record<PermissionAction, T>>;
}

export function createEmptyStoredPermissionMatrix() {
  return buildMatrix(() => false);
}

export function createFullScopedPermissionMatrix(scope: AccessScope = "all") {
  return buildMatrix(() => scope);
}

export const legacyMemberScopedPermissions: ScopedPermissionMatrix = {
  organization: {
    view: "all",
    create: null,
    update: null,
    delete: null,
  },
  member: {
    view: "all",
    create: null,
    update: null,
    delete: null,
  },
  department: {
    view: "all",
    create: null,
    update: null,
    delete: null,
  },
  jobRole: {
    view: "all",
    create: null,
    update: null,
    delete: null,
  },
  category: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  product: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  supplier: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  promotion: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  stock: {
    view: "all",
    create: "all",
    update: null,
    delete: null,
  },
  purchaseOrder: {
    view: "all",
    create: "all",
    update: null,
    delete: null,
  },
  customer: {
    view: "own",
    create: "own",
    update: "own",
    delete: "own",
  },
  order: {
    view: "own",
    create: "own",
    update: "own",
    delete: "own",
  },
  cashflow: {
    view: "all",
    create: null,
    update: "all",
    delete: null,
  },
  apiKey: {
    view: null,
    create: null,
    update: null,
    delete: null,
  },
};

export function buildScopedPermissionsFromStored(
  matrix: StoredPermissionMatrix,
  scope: AccessScope = "all"
) {
  return buildMatrix((resource, action) => (matrix[resource][action] ? scope : null));
}

export function normalizeStoredPermissionMatrix(raw: unknown) {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const normalized = createEmptyStoredPermissionMatrix();
  const rawRecord = raw as Record<string, unknown>;

  for (const resource of permissionResources) {
    const resourceValue = rawRecord[resource];
    if (!resourceValue || typeof resourceValue !== "object") {
      continue;
    }

    for (const action of permissionActions) {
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

  // Preserve legacy behavior for roles saved before supplier/promotion/purchase-order
  // had dedicated permissions. Older roles used product.* for supplier/promotion
  // and stock.* for purchase orders.
  const copyMissingResourcePermissions = (
    target: PermissionResource,
    source: PermissionResource
  ) => {
    const targetValue = rawRecord[target];
    if (targetValue && typeof targetValue === "object") {
      return;
    }

    normalized[target] = { ...normalized[source] };
  };

  copyMissingResourcePermissions("supplier", "product");
  copyMissingResourcePermissions("promotion", "product");
  copyMissingResourcePermissions("purchaseOrder", "stock");

  return normalized;
}

export function parseStoredPermissionMatrix(raw: unknown) {
  if (raw == null) {
    return null;
  }

  // jobRoles.permissions is jsonb, so the value is normally already an object.
  // We still accept a string payload for legacy rows / API inputs that haven't
  // been migrated yet.
  if (typeof raw === "string") {
    if (!raw) {
      return null;
    }
    try {
      return normalizeStoredPermissionMatrix(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  return normalizeStoredPermissionMatrix(raw);
}

export function serializeStoredPermissionMatrix(
  matrix: StoredPermissionMatrix
): StoredPermissionMatrix {
  // jsonb storage — return the object directly. Callers used to receive a
  // serialized string; updated call sites should hand the object to Drizzle.
  return matrix;
}

export function countEnabledPermissions(matrix: StoredPermissionMatrix) {
  return permissionResources.reduce(
    (total, resource) =>
      total +
      permissionActions.reduce(
        (resourceTotal, action) => resourceTotal + (matrix[resource][action] ? 1 : 0),
        0
      ),
    0
  );
}

export function scopedPermissionsToStored(matrix: ScopedPermissionMatrix) {
  return buildMatrix((resource, action) => matrix[resource][action] !== null);
}
