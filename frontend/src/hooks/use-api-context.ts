import { useMemo } from "react";
import { authClient } from "@/lib/auth-client";
import type { ApiContext } from "@/lib/api-client";

export function useApiContext() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const { data: activeOrg, isPending: activeOrgPending } =
    authClient.useActiveOrganization();
  const { data: orgs, isPending: orgsPending } =
    authClient.useListOrganizations();

  const organizationId = activeOrg?.id ?? orgs?.[0]?.id;
  const userId = session?.user?.id;
  const isPending = sessionPending || activeOrgPending || orgsPending;

  const context = useMemo<ApiContext | null>(() => {
    if (!organizationId || !userId) {
      return null;
    }
    return { organizationId, userId };
  }, [organizationId, userId]);

  return {
    context,
    userId,
    organizationId,
    isPending,
  };
}
