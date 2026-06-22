import * as React from "react";
import {
  BadgePercent,
  Boxes,
  Building2,
  ContactRound,
  FileText,
  GalleryVerticalEnd,
  LayoutDashboard,
  PackageSearch,
  ReceiptText,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Store,
  Truck,
  UserRoundCog,
  Wallet,
} from "lucide-react";
import { NavMain, type NavHub } from "@/components/nav-main";
import { TeamSwitcher } from "@/components/team-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import { authClient } from "@/lib/auth-client";
import { getTrevoLogoUrl, trevoBrandName } from "@/lib/brand";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: orgs } = authClient.useListOrganizations();
  const { can } = useWorkspaceAccess();
  const trevoLogoUrl = React.useMemo(() => getTrevoLogoUrl(), []);

  const canViewDashboard =
    can("order", "view") &&
    can("customer", "view") &&
    can("product", "view") &&
    can("cashflow", "view");
  const canViewCustomers = can("customer", "view");
  const canViewOrders = can("order", "view");
  const canViewCatalog = can("product", "view") && can("category", "view");
  const canViewSuppliers = can("supplier", "view");
  const canViewPromotions = can("promotion", "view");
  const canViewStock = can("stock", "view") && can("product", "view");
  const canViewPurchaseOrders = can("purchaseOrder", "view");
  const canViewCashflow = can("cashflow", "view");
  const canViewSystemOrganization =
    can("organization", "view") ||
    can("organization", "update") ||
    can("member", "view") ||
    can("member", "update") ||
    can("department", "view") ||
    can("jobRole", "view");
  const canViewApiKeys =
    can("apiKey", "view") || can("apiKey", "create") || can("apiKey", "update");
  const canViewSystemConfiguration = can("organization", "view") || can("organization", "update");

  const hubs: NavHub[] = [
    ...(canViewDashboard
      ? [
          {
            title: "Tổng quan",
            icon: LayoutDashboard,
            url: "/",
          } satisfies NavHub,
        ]
      : []),
    {
      title: "Bán hàng",
      icon: ReceiptText,
      children: [
        ...(canViewOrders
          ? [{ title: "Đơn bán hàng", url: "/orders", icon: ReceiptText }]
          : []),
        ...(canViewCustomers
          ? [{ title: "Khách hàng", url: "/customers", icon: ContactRound }]
          : []),
        ...(canViewPromotions
          ? [{ title: "Khuyến mãi", url: "/promotions", icon: BadgePercent }]
          : []),
      ],
    },
    {
      title: "Mua hàng",
      icon: ShoppingCart,
      children: [
        ...(canViewSuppliers
          ? [{ title: "Nhà cung cấp", url: "/suppliers", icon: Store }]
          : []),
        ...(canViewPurchaseOrders
          ? [{ title: "Phiếu nhập hàng", url: "/purchase-orders", icon: Truck }]
          : []),
      ],
    },
    {
      title: "Kho vận",
      icon: Boxes,
      children: [
        ...(canViewCatalog
          ? [{ title: "Sản phẩm", url: "/products", icon: Boxes }]
          : []),
        ...(canViewStock
          ? [{ title: "Tồn kho", url: "/stocks", icon: PackageSearch }]
          : []),
      ],
    },
    {
      title: "Tài chính",
      icon: Wallet,
      children: [
        ...(canViewCashflow
          ? [{ title: "Dòng tiền", url: "/cashflow", icon: Wallet }]
          : []),
        ...(canViewDashboard
          ? [{ title: "Báo cáo doanh thu", url: "/report/revenue", icon: FileText }]
          : []),
      ],
    },
    ...(canViewSystemOrganization
      ? [
          {
            title: "Nhân sự & phân quyền",
            icon: Building2,
            url: "/settings/organization",
          } satisfies NavHub,
        ]
      : []),
    {
      title: "Quản trị hệ thống",
      icon: ShieldCheck,
      children: [
        ...(canViewSystemConfiguration
          ? [{ title: "Cấu hình hệ thống", url: "/settings/configuration", icon: Settings2 }]
          : []),
        { title: "Tài khoản người dùng", url: "/settings/account", icon: UserRoundCog },
        ...(canViewApiKeys
          ? [{ title: "Tích hợp API", url: "/system/api-keys", icon: ShieldCheck }]
          : []),
      ],
    },
  ].filter((hub) => hub.url || (hub.children?.length ?? 0) > 0);

  const teams = orgs?.length
    ? orgs.map((org) => ({
        id: org.id,
        name: org.name,
        logoUrl: org.logo || trevoLogoUrl,
        icon: GalleryVerticalEnd,
        plan: "Không gian làm việc",
      }))
    : [
        {
          id: "trevo",
          name: trevoBrandName,
          logoUrl: trevoLogoUrl,
          icon: GalleryVerticalEnd,
          plan: "Không gian làm việc",
        },
      ];

  return (
    <Sidebar collapsible="icon" variant="inset" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain hubs={hubs} />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
