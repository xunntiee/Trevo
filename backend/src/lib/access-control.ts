import type { RequestHandler } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { jobRoles, member, memberProfiles } from "../db/schema";
import {
  buildScopedPermissionsFromStored,
  createFullScopedPermissionMatrix,
  legacyMemberScopedPermissions,
  parseStoredPermissionMatrix,
  permissionActions,
  permissionResources,
  scopedPermissionsToStored,
  type AccessScope,
  type PermissionAction,
  type PermissionResource,
  type ScopedPermissionMatrix,
  type StoredPermissionMatrix,
} from "./permission-matrix";
import { HttpError } from "./http-error";

export type Resource = PermissionResource;
export type Action = PermissionAction;

export type AccessContext = {
  userId: string;
  memberId: string;
  role: string;
  jobRoleId: string | null;
  jobRoleName: string | null;
  scope: AccessScope;
  resource: Resource;
  action: Action;
};

export type MembershipRecord = {
  memberId: string;
  userId: string;
  role: string;
  jobRoleId: string | null;
  jobRoleName: string | null;
  jobRoleIsActive: boolean | null;
  jobRolePermissions: string | null;
};

export type EffectiveAccessProfile = {
  userId: string;
  memberId: string;
  role: string;
  jobRoleId: string | null;
  jobRoleName: string | null;
  source: "owner" | "jobRole" | "legacy";
  scopes: ScopedPermissionMatrix;
  permissions: StoredPermissionMatrix;
};

function createStoredPermissionsFromScopes(scopes: ScopedPermissionMatrix) {
  return scopedPermissionsToStored(scopes);
}

function resolveEffectivePermissions(
  membership: MembershipRecord
): Pick<EffectiveAccessProfile, "source" | "scopes" | "permissions"> {
  if (membership.role === "owner") {
    const scopes = createFullScopedPermissionMatrix("all");
    return {
      source: "owner",
      scopes,
      permissions: createStoredPermissionsFromScopes(scopes),
    };
  }

  if (membership.role !== "member") {
    throw new HttpError(403, `Unsupported role: ${membership.role}`);
  }

  const configuredPermissions =
    membership.jobRoleIsActive === true
      ? parseStoredPermissionMatrix(membership.jobRolePermissions)
      : null;

  if (configuredPermissions) {
    return {
      source: "jobRole",
      scopes: buildScopedPermissionsFromStored(configuredPermissions, "all"),
      permissions: configuredPermissions,
    };
  }

  return {
    source: "legacy",
    scopes: legacyMemberScopedPermissions,
    permissions: createStoredPermissionsFromScopes(legacyMemberScopedPermissions),
  };
}

export async function resolveMembership(
  organizationId: string,
  userId: string | undefined
): Promise<MembershipRecord> {
  if (!userId) {
    throw new HttpError(401, "Missing user context. Pass header x-user-id.");
  }

  const rows = await db
    .select({
      memberId: member.id,
      userId: member.userId,
      role: member.role,
      jobRoleId: memberProfiles.jobRoleId,
      jobRoleName: jobRoles.name,
      jobRoleIsActive: jobRoles.isActive,
      jobRolePermissions: jobRoles.permissions,
    })
    .from(member)
    .leftJoin(memberProfiles, eq(memberProfiles.memberId, member.id))
    .leftJoin(jobRoles, eq(jobRoles.id, memberProfiles.jobRoleId))
    .where(
      and(eq(member.organizationId, organizationId), eq(member.userId, userId))
    )
    .limit(1);

  const membership = rows[0];
  if (!membership) {
    throw new HttpError(403, "User is not a member of this organization");
  }

  return membership;
}

export async function resolveEffectiveAccessProfile(
  organizationId: string,
  userId: string | undefined
): Promise<EffectiveAccessProfile> {
  const membership = await resolveMembership(organizationId, userId);
  const effective = resolveEffectivePermissions(membership);

  return {
    userId: membership.userId,
    memberId: membership.memberId,
    role: membership.role,
    jobRoleId: membership.jobRoleId,
    jobRoleName: membership.jobRoleName,
    source: effective.source,
    scopes: effective.scopes,
    permissions: effective.permissions,
  };
}

export async function resolveAccess(
  organizationId: string,
  userId: string | undefined,
  resource: Resource,
  action: Action
): Promise<Omit<AccessContext, "resource" | "action">> {
  const profile = await resolveEffectiveAccessProfile(organizationId, userId);
  const scope = profile.scopes[resource][action];

  if (!scope) {
    throw new HttpError(403, "Insufficient permissions");
  }

  return {
    userId: profile.userId,
    memberId: profile.memberId,
    role: profile.role,
    jobRoleId: profile.jobRoleId,
    jobRoleName: profile.jobRoleName,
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

export const accessControlMetadata = {
  permissionResources,
  permissionActions,
};
