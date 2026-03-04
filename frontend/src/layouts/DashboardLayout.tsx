import { useEffect, useRef } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { authClient } from "@/lib/auth-client";
import { Navigate, Outlet } from "react-router-dom";
import { Separator } from "@/components/ui/separator";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";

export default function DashboardLayout() {
  const { data: orgs, isPending: orgsPending } =
    authClient.useListOrganizations();
  const { data: activeOrg, isPending: activeOrgPending } =
    authClient.useActiveOrganization();
  const isSettingOrg = useRef(false);

  useEffect(() => {
    // Check if we need to auto-set the active organization
    if (
      !activeOrgPending &&
      !orgsPending &&
      !activeOrg &&
      orgs &&
      orgs.length > 0 &&
      !isSettingOrg.current
    ) {
      isSettingOrg.current = true;
      authClient.organization
        .setActive({ organizationId: orgs[0].id })
        .then(() => {
          // Better Auth's reactive hooks will automatically trigger a re-render
        })
        .catch(console.error);
    }
  }, [activeOrg, activeOrgPending, orgs, orgsPending]);

  if (orgsPending || activeOrgPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground animate-pulse">
            Loading Workspace Data...
          </p>
        </div>
      </div>
    );
  }

  // If user has no organizations at all, force them to onboarding
  if (!orgs?.length) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 border-b bg-background px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbPage>
                  {activeOrg?.name || "Dashboard"}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
