import type { RequestHandler } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { member } from "../db/schema";
import { HttpError } from "./http-error";

export type Resource =
  | "order"
  | "customer"
  | "product"
  | "category"
  | "stock"
  | "cashflow"
  | "apiKey"
  | "workspace";
export type Action = "view" | "create" | "update" | "delete";
export type AccessScope = "all" | "own";
export type AccessContext = {
  userId: string;
  memberId: string;
  role: string;
  scope: AccessScope;
  resource: Resource;
  action: Action;
};

type PermissionMap = Record<Resource, Record<Action, AccessScope | null>>;

const ownerPermissions: PermissionMap = {
  order: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  customer: {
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
  category: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  stock: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  cashflow: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  apiKey: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  workspace: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
};

const memberPermissions: PermissionMap = {
  order: {
    view: "own",
    create: "own",
    update: "own",
    delete: "own",
  },
  customer: {
    view: "own",
    create: "own",
    update: "own",
    delete: "own",
  },
  product: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  category: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  stock: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  cashflow: {
    view: "all",
    create: "all",
    update: "all",
    delete: "all",
  },
  apiKey: {
    view: null,
    create: null,
    update: null,
    delete: null,
  },
  workspace: {
    view: "all",
    create: null,
    update: null,
    delete: null,
  },
};

function getPermissionsByRole(role: string): PermissionMap | null {
  if (role === "owner") {
    return ownerPermissions;
  }
  if (role === "member") {
    return memberPermissions;
  }
  return null;
}

export async function resolveAccess(
  organizationId: string,
  userId: string | undefined,
  resource: Resource,
  action: Action
): Promise<Omit<AccessContext, "resource" | "action">> {
  if (!userId) {
    throw new HttpError(401, "Missing user context. Pass header x-user-id.");
  }

  const membership = await resolveMembership(organizationId, userId);

  if (!membership) {
    throw new HttpError(403, "User is not a member of this organization");
  }

  const permissions = getPermissionsByRole(membership.role);
  if (!permissions) {
    throw new HttpError(403, `Unsupported role: ${membership.role}`);
  }

  const scope = permissions[resource][action];
  if (!scope) {
    throw new HttpError(403, "Insufficient permissions");
  }

  return {
    userId,
    memberId: membership.id,
    role: membership.role,
    scope,
  };
}

export function authorize(resource: Resource, action: Action): RequestHandler {
  return async (req, _res, next) => {
    if (!req.organizationId) {
      next(
        new HttpError(
          400,
          "Missing organization context. Pass header x-organization-id."
        )
      );
      return;
    }

    try {
      const access = await resolveAccess(
        req.organizationId,
        req.userId,
        resource,
        action
      );
      req.accessContext = {
        ...access,
        resource,
        action,
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}

export async function resolveMembership(
  organizationId: string,
  userId: string | undefined
) {
  if (!userId) {
    throw new HttpError(401, "Missing user context. Pass header x-user-id.");
  }

  const membership = await db.query.member.findFirst({
    where: and(
      eq(member.organizationId, organizationId),
      eq(member.userId, userId)
    ),
    columns: {
      id: true,
      role: true,
      userId: true,
    },
  });

  if (!membership) {
    throw new HttpError(403, "User is not a member of this organization");
  }

  return membership;
}

export function assertOwnScope(
  scope: AccessScope,
  record: { createdBy: string | null; assignedTo: string | null },
  context: { userId: string; memberId: string },
  resourceLabel: string
) {
  if (scope === "all") {
    return;
  }

  const isOwner =
    record.createdBy === context.userId ||
    (record.assignedTo !== null && record.assignedTo === context.memberId);

  if (!isOwner) {
    throw new HttpError(403, `You only have own-scope access for ${resourceLabel}`);
  }
}
