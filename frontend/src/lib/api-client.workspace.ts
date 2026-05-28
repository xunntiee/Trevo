import {
  countEnabledWorkspacePermissions,
  normalizeWorkspacePermissionMatrix,
} from "@/lib/workspace-permissions";
import type {
  ApiContext,
  ApiEnvelope,
  ApiKeyCreated,
  ApiKeyRecord,
  WorkspaceAccess,
  WorkspaceDepartment,
  WorkspaceDepartmentPayload,
  WorkspaceJobRole,
  WorkspaceJobRolePayload,
  WorkspaceMember,
  WorkspaceMemberProfilePayload,
} from "@/lib/api-client.core";
import { api, withContext } from "@/lib/api-client.core";

export async function listWorkspaceMembers(context: ApiContext) {
  const response = await api.get<ApiEnvelope<WorkspaceMember[]>>(
    "/workspace/members",
    withContext(context),
  );
  return response.data.data;
}

export async function getWorkspaceAccess(context: ApiContext) {
  const response = await api.get<ApiEnvelope<WorkspaceAccess>>(
    "/workspace/access",
    withContext(context),
  );
  return {
    ...response.data.data,
    permissions: normalizeWorkspacePermissionMatrix(response.data.data.permissions),
    enabledPermissionCount:
      response.data.data.enabledPermissionCount ??
      countEnabledWorkspacePermissions(
        normalizeWorkspacePermissionMatrix(response.data.data.permissions),
      ),
  };
}

export async function listWorkspaceDepartments(context: ApiContext) {
  const response = await api.get<ApiEnvelope<WorkspaceDepartment[]>>(
    "/workspace/departments",
    withContext(context),
  );
  return response.data.data;
}

export async function listWorkspaceJobRoles(context: ApiContext) {
  const response = await api.get<ApiEnvelope<WorkspaceJobRole[]>>(
    "/workspace/job-roles",
    withContext(context),
  );
  return response.data.data.map((role) => ({
    ...role,
    permissions: normalizeWorkspacePermissionMatrix(role.permissions),
    enabledPermissionCount:
      role.enabledPermissionCount ??
      countEnabledWorkspacePermissions(normalizeWorkspacePermissionMatrix(role.permissions)),
  }));
}

export async function createWorkspaceDepartment(
  context: ApiContext,
  payload: WorkspaceDepartmentPayload,
) {
  const response = await api.post<ApiEnvelope<WorkspaceDepartment>>(
    "/workspace/departments",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function updateWorkspaceDepartment(
  context: ApiContext,
  departmentId: string,
  payload: WorkspaceDepartmentPayload,
) {
  const response = await api.patch<ApiEnvelope<WorkspaceDepartment>>(
    `/workspace/departments/${departmentId}`,
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function deleteWorkspaceDepartment(
  context: ApiContext,
  departmentId: string,
) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(
    `/workspace/departments/${departmentId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function createWorkspaceJobRole(
  context: ApiContext,
  payload: WorkspaceJobRolePayload,
) {
  const response = await api.post<ApiEnvelope<WorkspaceJobRole>>(
    "/workspace/job-roles",
    payload,
    withContext(context),
  );
  return {
    ...response.data.data,
    permissions: normalizeWorkspacePermissionMatrix(response.data.data.permissions),
    enabledPermissionCount:
      response.data.data.enabledPermissionCount ??
      countEnabledWorkspacePermissions(
        normalizeWorkspacePermissionMatrix(response.data.data.permissions),
      ),
  };
}

export async function updateWorkspaceJobRole(
  context: ApiContext,
  jobRoleId: string,
  payload: WorkspaceJobRolePayload,
) {
  const response = await api.patch<ApiEnvelope<WorkspaceJobRole>>(
    `/workspace/job-roles/${jobRoleId}`,
    payload,
    withContext(context),
  );
  return {
    ...response.data.data,
    permissions: normalizeWorkspacePermissionMatrix(response.data.data.permissions),
    enabledPermissionCount:
      response.data.data.enabledPermissionCount ??
      countEnabledWorkspacePermissions(
        normalizeWorkspacePermissionMatrix(response.data.data.permissions),
      ),
  };
}

export async function deleteWorkspaceJobRole(
  context: ApiContext,
  jobRoleId: string,
) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(
    `/workspace/job-roles/${jobRoleId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function updateWorkspaceMemberProfile(
  context: ApiContext,
  memberId: string,
  payload: WorkspaceMemberProfilePayload,
) {
  const response = await api.patch<ApiEnvelope<WorkspaceMember>>(
    `/workspace/members/${memberId}/profile`,
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function listApiKeys(context: ApiContext) {
  const response = await api.get<ApiEnvelope<ApiKeyRecord[]>>(
    "/api-keys",
    withContext(context),
  );
  return response.data.data;
}

export async function createApiKey(
  context: ApiContext,
  payload: {
    name: string;
    allowedIps?: string[];
    allowedOrigins?: string[];
    expiresAt?: string;
  },
) {
  const response = await api.post<ApiEnvelope<ApiKeyCreated>>(
    "/api-keys",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function revokeApiKey(context: ApiContext, apiKeyId: string) {
  const response = await api.post<ApiEnvelope<{ revoked: boolean }>>(
    `/api-keys/${apiKeyId}/revoke`,
    {},
    withContext(context),
  );
  return response.data.data;
}
