import { randomUUID } from "node:crypto";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  customers,
  departments,
  jobRoles,
  member,
  memberProfiles,
  orders,
  user,
} from "../../db/schema";
import {
  resolveAccess,
  resolveEffectiveAccessProfile,
} from "../../lib/access-control";
import { HttpError } from "../../lib/http-error";
import {
  countEnabledPermissions,
  createEmptyStoredPermissionMatrix,
  normalizeStoredPermissionMatrix,
  parseStoredPermissionMatrix,
  serializeStoredPermissionMatrix,
} from "../../lib/permission-matrix";

type CreateDepartmentInput = {
  organizationId: string;
  userId?: string;
  name: string;
  code?: string | null;
  description?: string | null;
  parentDepartmentId?: string | null;
  managerMemberId?: string | null;
};

type UpdateDepartmentInput = {
  organizationId: string;
  userId?: string;
  id: string;
  name?: string;
  code?: string | null;
  description?: string | null;
  parentDepartmentId?: string | null;
  managerMemberId?: string | null;
  isActive?: boolean;
};

type CreateJobRoleInput = {
  organizationId: string;
  userId?: string;
  name: string;
  description?: string | null;
  permissions?: unknown | null;
};

type UpdateJobRoleInput = {
  organizationId: string;
  userId?: string;
  id: string;
  name?: string;
  description?: string | null;
  permissions?: unknown | null;
  isActive?: boolean;
};

type UpdateMemberProfileInput = {
  organizationId: string;
  userId?: string;
  memberId: string;
  avatarUrl?: string | null;
  memberCode?: string | null;
  employeeCode?: string | null;
  jobTitle?: string | null;
  phone?: string | null;
  address?: string | null;
  status?: string | null;
  departmentId?: string | null;
  jobRoleId?: string | null;
  joinedAt?: string | null;
};

function toDate(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  return new Date(value);
}

function normalizeRolePermissionsInput(value: unknown) {
  return normalizeStoredPermissionMatrix(value);
}

function presentJobRole<
  T extends {
    permissions: unknown;
  },
>(role: T) {
  const permissions =
    parseStoredPermissionMatrix(role.permissions) ?? createEmptyStoredPermissionMatrix();

  return {
    ...role,
    permissions,
    enabledPermissionCount: countEnabledPermissions(permissions),
  };
}

async function ensureDepartmentBelongsOrg(
  organizationId: string,
  departmentId: string | null | undefined
) {
  if (!departmentId) {
    return null;
  }

  const existing = await db.query.departments.findFirst({
    where: and(eq(departments.id, departmentId), eq(departments.organizationId, organizationId)),
    columns: { id: true },
  });

  if (!existing) {
    throw new HttpError(400, "Department does not exist in this organization");
  }

  return existing.id;
}

async function ensureJobRoleBelongsOrg(
  organizationId: string,
  jobRoleId: string | null | undefined
) {
  if (!jobRoleId) {
    return null;
  }

  const existing = await db.query.jobRoles.findFirst({
    where: and(eq(jobRoles.id, jobRoleId), eq(jobRoles.organizationId, organizationId)),
    columns: { id: true },
  });

  if (!existing) {
    throw new HttpError(400, "Job role does not exist in this organization");
  }

  return existing.id;
}

async function ensureMemberBelongsOrg(
  organizationId: string,
  memberId: string | null | undefined
) {
  if (!memberId) {
    return null;
  }

  const existing = await db.query.member.findFirst({
    where: and(eq(member.id, memberId), eq(member.organizationId, organizationId)),
    columns: { id: true },
  });

  if (!existing) {
    throw new HttpError(400, "Member does not exist in this organization");
  }

  return existing.id;
}

export async function listWorkspaceMembersService(
  organizationId: string,
  userId: string | undefined
) {
  await resolveAccess(organizationId, userId, "member", "view");

  const [rows, orderCounts, customerCounts] = await Promise.all([
    db
      .select({
        memberId: member.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        role: member.role,
        avatarUrl: memberProfiles.avatarUrl,
        memberCode: memberProfiles.memberCode,
        employeeCode: memberProfiles.employeeCode,
        jobTitle: memberProfiles.jobTitle,
        phone: memberProfiles.phone,
        address: memberProfiles.address,
        status: memberProfiles.status,
        departmentId: memberProfiles.departmentId,
        departmentName: departments.name,
        jobRoleId: memberProfiles.jobRoleId,
        jobRoleName: jobRoles.name,
        joinedAt: memberProfiles.joinedAt,
      })
      .from(member)
      .innerJoin(user, eq(member.userId, user.id))
      .leftJoin(memberProfiles, eq(memberProfiles.memberId, member.id))
      .leftJoin(departments, eq(memberProfiles.departmentId, departments.id))
      .leftJoin(jobRoles, eq(memberProfiles.jobRoleId, jobRoles.id))
      .where(eq(member.organizationId, organizationId))
      .orderBy(asc(member.createdAt)),
    db
      .select({
        memberId: orders.assignedTo,
        total: sql<number>`count(*)`,
      })
      .from(orders)
      .where(eq(orders.organizationId, organizationId))
      .groupBy(orders.assignedTo),
    db
      .select({
        memberId: customers.assignedTo,
        total: sql<number>`count(*)`,
      })
      .from(customers)
      .where(and(eq(customers.organizationId, organizationId), isNull(customers.deletedAt)))
      .groupBy(customers.assignedTo),
  ]);

  const orderCountByMemberId = new Map(
    orderCounts
      .filter((row): row is { memberId: string; total: number } => Boolean(row.memberId))
      .map((row) => [row.memberId, Number(row.total)])
  );
  const customerCountByMemberId = new Map(
    customerCounts
      .filter((row): row is { memberId: string; total: number } => Boolean(row.memberId))
      .map((row) => [row.memberId, Number(row.total)])
  );

  return rows.map((row) => ({
    ...row,
    assignedOrderCount: orderCountByMemberId.get(row.memberId) ?? 0,
    assignedCustomerCount: customerCountByMemberId.get(row.memberId) ?? 0,
  }));
}

export async function listDepartmentsService(
  organizationId: string,
  userId: string | undefined
) {
  await resolveAccess(organizationId, userId, "department", "view");

  return db.query.departments.findMany({
    where: eq(departments.organizationId, organizationId),
    orderBy: [asc(departments.name)],
  });
}

export async function createDepartmentService(input: CreateDepartmentInput) {
  const { organizationId, userId, name, code, description, parentDepartmentId, managerMemberId } =
    input;
  await resolveAccess(organizationId, userId, "department", "create");

  await ensureDepartmentBelongsOrg(organizationId, parentDepartmentId);
  await ensureMemberBelongsOrg(organizationId, managerMemberId);

  const [created] = await db
    .insert(departments)
    .values({
      id: randomUUID(),
      organizationId,
      name,
      code: code ?? null,
      description: description ?? null,
      parentDepartmentId: parentDepartmentId ?? null,
      managerMemberId: managerMemberId ?? null,
      updatedAt: new Date(),
    })
    .returning();

  return created;
}

export async function updateDepartmentService(input: UpdateDepartmentInput) {
  const {
    organizationId,
    userId,
    id,
    name,
    code,
    description,
    parentDepartmentId,
    managerMemberId,
    isActive,
  } = input;
  await resolveAccess(organizationId, userId, "department", "update");

  const existing = await db.query.departments.findFirst({
    where: and(eq(departments.id, id), eq(departments.organizationId, organizationId)),
  });

  if (!existing) {
    throw new HttpError(404, "Department not found");
  }

  await ensureDepartmentBelongsOrg(organizationId, parentDepartmentId);
  await ensureMemberBelongsOrg(organizationId, managerMemberId);

  const [updated] = await db
    .update(departments)
    .set({
      name: name ?? existing.name,
      code: code === undefined ? existing.code : (code ?? null),
      description: description === undefined ? existing.description : (description ?? null),
      parentDepartmentId:
        parentDepartmentId === undefined
          ? existing.parentDepartmentId
          : (parentDepartmentId ?? null),
      managerMemberId:
        managerMemberId === undefined
          ? existing.managerMemberId
          : (managerMemberId ?? null),
      isActive: isActive ?? existing.isActive,
      updatedAt: new Date(),
    })
    .where(and(eq(departments.id, id), eq(departments.organizationId, organizationId)))
    .returning();

  return updated;
}

export async function deleteDepartmentService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  await resolveAccess(organizationId, userId, "department", "delete");

  const [updated] = await db
    .update(departments)
    .set({
      isActive: false,
      updatedAt: new Date(),
    })
    .where(and(eq(departments.id, id), eq(departments.organizationId, organizationId)))
    .returning({ id: departments.id });

  if (!updated) {
    throw new HttpError(404, "Department not found");
  }

  return { deleted: true };
}

export async function listJobRolesService(
  organizationId: string,
  userId: string | undefined
) {
  await resolveAccess(organizationId, userId, "jobRole", "view");

  const roles = await db.query.jobRoles.findMany({
    where: eq(jobRoles.organizationId, organizationId),
    orderBy: [asc(jobRoles.name)],
  });

  return roles.map(presentJobRole);
}

export async function createJobRoleService(input: CreateJobRoleInput) {
  const { organizationId, userId, name, description, permissions } = input;
  await resolveAccess(organizationId, userId, "jobRole", "create");
  const normalizedPermissions = normalizeRolePermissionsInput(permissions);

  const [created] = await db
    .insert(jobRoles)
    .values({
      id: randomUUID(),
      organizationId,
      name,
      description: description ?? null,
      permissions:
        permissions === undefined
          ? null
          : normalizedPermissions
            ? serializeStoredPermissionMatrix(normalizedPermissions)
            : null,
      updatedAt: new Date(),
    })
    .returning();

  return presentJobRole(created);
}

export async function updateJobRoleService(input: UpdateJobRoleInput) {
  const { organizationId, userId, id, name, description, permissions, isActive } = input;
  await resolveAccess(organizationId, userId, "jobRole", "update");

  const existing = await db.query.jobRoles.findFirst({
    where: and(eq(jobRoles.id, id), eq(jobRoles.organizationId, organizationId)),
  });

  if (!existing) {
    throw new HttpError(404, "Job role not found");
  }

  const normalizedPermissions = normalizeRolePermissionsInput(permissions);
  const [updated] = await db
    .update(jobRoles)
    .set({
      name: name ?? existing.name,
      description: description === undefined ? existing.description : (description ?? null),
      permissions:
        permissions === undefined
          ? existing.permissions
          : normalizedPermissions
            ? serializeStoredPermissionMatrix(normalizedPermissions)
            : null,
      isActive: isActive ?? existing.isActive,
      updatedAt: new Date(),
    })
    .where(and(eq(jobRoles.id, id), eq(jobRoles.organizationId, organizationId)))
    .returning();

  return presentJobRole(updated);
}

export async function deleteJobRoleService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  await resolveAccess(organizationId, userId, "jobRole", "delete");

  const [updated] = await db
    .update(jobRoles)
    .set({
      isActive: false,
      updatedAt: new Date(),
    })
    .where(and(eq(jobRoles.id, id), eq(jobRoles.organizationId, organizationId)))
    .returning({ id: jobRoles.id });

  if (!updated) {
    throw new HttpError(404, "Job role not found");
  }

  return { deleted: true };
}

export async function updateMemberProfileService(input: UpdateMemberProfileInput) {
  const {
    organizationId,
    userId,
    memberId,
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
  } = input;
  await resolveAccess(organizationId, userId, "member", "update");
  await ensureMemberBelongsOrg(organizationId, memberId);
  await ensureDepartmentBelongsOrg(organizationId, departmentId);
  await ensureJobRoleBelongsOrg(organizationId, jobRoleId);

  const existing = await db.query.memberProfiles.findFirst({
    where: eq(memberProfiles.memberId, memberId),
  });

  if (!existing) {
    const [created] = await db
      .insert(memberProfiles)
      .values({
        memberId,
        organizationId,
        avatarUrl: avatarUrl ?? null,
        memberCode: memberCode ?? null,
        employeeCode: employeeCode ?? null,
        jobTitle: jobTitle ?? null,
        phone: phone ?? null,
        address: address ?? null,
        status: status ?? "active",
        departmentId: departmentId ?? null,
        jobRoleId: jobRoleId ?? null,
        joinedAt: toDate(joinedAt),
        updatedAt: new Date(),
      })
      .returning();

    return created;
  }

  const [updated] = await db
    .update(memberProfiles)
    .set({
      avatarUrl: avatarUrl === undefined ? existing.avatarUrl : avatarUrl,
      memberCode: memberCode === undefined ? existing.memberCode : memberCode,
      employeeCode: employeeCode === undefined ? existing.employeeCode : employeeCode,
      jobTitle: jobTitle === undefined ? existing.jobTitle : jobTitle,
      phone: phone === undefined ? existing.phone : phone,
      address: address === undefined ? existing.address : address,
      status: status ?? existing.status,
      departmentId: departmentId === undefined ? existing.departmentId : departmentId,
      jobRoleId: jobRoleId === undefined ? existing.jobRoleId : jobRoleId,
      joinedAt: joinedAt === undefined ? existing.joinedAt : toDate(joinedAt),
      updatedAt: new Date(),
    })
    .where(eq(memberProfiles.memberId, memberId))
    .returning();

  return updated;
}

export async function getWorkspaceAccessService(
  organizationId: string,
  userId: string | undefined
) {
  const profile = await resolveEffectiveAccessProfile(organizationId, userId);

  return {
    memberId: profile.memberId,
    role: profile.role,
    jobRoleId: profile.jobRoleId,
    jobRoleName: profile.jobRoleName,
    isOwner: profile.role === "owner",
    source: profile.source,
    permissions: profile.permissions,
    enabledPermissionCount: countEnabledPermissions(profile.permissions),
  };
}
