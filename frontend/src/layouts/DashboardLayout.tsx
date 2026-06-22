import { authClient } from "@/lib/auth-client";
import { useMemo } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { AppSidebar } from "@/components/app-sidebar";
import { NavUser } from "@/components/nav-user";
import { ModeToggle } from "@/components/mode-toggle";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TrevoAssistant } from "@/features/ai-assistant/trevo-assistant";

const pageTitles: Record<string, string> = {
  "/": "Tổng quan",
  "/categories": "Danh mục",
  "/products": "Sản phẩm",
  "/stocks": "Kho",
  "/suppliers": "Nhà cung cấp",
  "/promotions": "Khuyến mãi",
  "/purchase-orders": "Phiếu nhập hàng",
  "/orders": "Đơn hàng",
  "/orders/new": "Tạo đơn hàng",
  "/orders/:orderId": "Chi tiết đơn hàng",
  "/customers": "Khách hàng",
  "/cashflow": "Dòng tiền",
  "/settings": "Quản trị hệ thống",
  "/settings/documents": "Tài liệu",
  "/settings/organization": "Doanh nghiệp",
  "/settings/configuration": "Cấu hình hệ thống",
  "/settings/account": "Tài khoản người dùng",
  "/settings/workspace": "Doanh nghiệp",
  "/settings/members": "Thành viên",
  "/system/api-keys": "Tích hợp API",
};

const dynamicPageTitles: Array<{ matcher: RegExp; title: string }> = [
  { matcher: /^\/orders\/[^/]+$/, title: "Chi tiết đơn hàng" },
  { matcher: /^\/orders\/[^/]+\/print$/, title: "In hóa đơn" },
  { matcher: /^\/customers\/[^/]+$/, title: "Chi tiết khách hàng" },
  { matcher: /^\/suppliers\/[^/]+$/, title: "Chi tiết nhà cung cấp" },
  { matcher: /^\/purchase-orders\/[^/]+$/, title: "Chi tiết phiếu nhập" },
];

export default function DashboardLayout() {
  const { data: session } = authClient.useSession();
  const { data: activeOrganization } = authClient.useActiveOrganization();
  const { data: orgs, isPending: orgsPending } =
    authClient.useListOrganizations();
  const location = useLocation();

  const pageTitle = useMemo(() => {
    const direct = pageTitles[location.pathname];
    if (direct) {
      return direct;
    }

    const dynamic = dynamicPageTitles.find(({ matcher }) => matcher.test(location.pathname));
    if (dynamic) {
      return dynamic.title;
    }

    const firstSegment = `/${location.pathname.split("/").filter(Boolean)[0] ?? ""}`;
    return pageTitles[firstSegment] ?? "Trevo";
  }, [location.pathname]);

  const user = session?.user
    ? {
        name: session.user.name,
        email: session.user.email,
        avatar: session.user.image || "",
      }
    : { name: "", email: "", avatar: "" };
  const workspaceLabel = activeOrganization?.name || orgs?.[0]?.name || "Trevo";

  if (orgsPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground animate-pulse">
            Đang tải dữ liệu không gian làm việc...
          </p>
        </div>
      </div>
    );
  }

  if (!orgs?.length) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-background/85 pr-4 backdrop-blur supports-[backdrop-filter]:bg-background/70">
          <div className="flex items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem className="hidden md:block">
                  <BreadcrumbLink href="#">{workspaceLabel}</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden md:block" />
                <BreadcrumbItem>
                  <BreadcrumbPage>{pageTitle}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="flex items-center gap-2">
            <ModeToggle />
            <NavUser user={user} />
          </div>
        </header>
        <div className="flex flex-1 flex-col bg-[radial-gradient(circle_at_top,_hsl(var(--muted))_0%,_transparent_35%)]">
          <div className="mx-auto flex w-full max-w-[1640px] flex-1 flex-col gap-4 p-3 sm:p-4 lg:p-6">
            <Outlet />
          </div>
        </div>
        <TrevoAssistant />
      </SidebarInset>
    </SidebarProvider>
  );
}
