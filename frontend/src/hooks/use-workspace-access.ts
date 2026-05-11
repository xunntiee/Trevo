import { useQuery } from "@tanstack/react-query";
import { useApiContext } from "@/hooks/use-api-context";
import { getWorkspaceAccess } from "@/lib/api-client";
import {
  hasWorkspacePermission,
  type WorkspacePermissionAction,
  type WorkspacePermissionResource,
} from "@/lib/workspace-permissions";

export function useWorkspaceAccess() {
  const { context, isPending: contextPending } = useApiContext();

  const accessQuery = useQuery({
    queryKey: ["workspace-access", context?.organizationId, context?.userId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return getWorkspaceAccess(context);
    },
    enabled: Boolean(context),
  });

  const access = accessQuery.data ?? null;

  function can(resource: WorkspacePermissionResource, action: WorkspacePermissionAction) {
    return hasWorkspacePermission(access, resource, action);
  }

  return {
    access,
    accessQuery,
    isPending: contextPending || accessQuery.isLoading,
    can,
  };
}
