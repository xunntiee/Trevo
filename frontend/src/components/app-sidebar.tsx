import * as React from "react";
import {
  BadgePercent,
  Boxes,
  BookText,
  Building2,
  ContactRound,
  GalleryVerticalEnd,
  LayoutDashboard,
  PackageSearch,
  ReceiptText,
  Settings2,
  ShieldCheck,
  Store,
  Truck,
  UserRoundCog,
  Wallet,
} from "lucide-react";
import { NavMain, type NavHub } from "@/components/nav-main";
import { TeamSwitcher } from "@/components/team-switcher";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import { authClient } from "@/lib/auth-client";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: orgs } = authClient.useListOrganizations();
  const { data: session } = authClient.useSession();
  const { can } = useWorkspaceAccess();

  const user = session?.user
    ? {
        name: session.user.name,
        email: session.user.email,
        avatar: session.user.image || "",
      }
    : { name: "", email: "", avatar: "" };

  const canViewDashboard =
    can("order", "view") &&
    can("customer", "view") &&
    can("product", "view") &&
    can("cashflow", "view");
  const canViewCustomers = can("customer", "view");
  const canViewOrders = can("order", "view");
  const canViewCatalog = can("product", "view") && can("category", "view");
  const canViewSuppliers = can("product", "view");
  const canViewPromotions = can("product", "view");
  const canViewStock = can("stock", "view") && can("product", "view");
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
      title: "Kinh doanh",
      icon: ReceiptText,
      children: [
        ...(canViewCustomers
          ? [{ title: "Khách hàng", url: "/customers", icon: ContactRound }]
          : []),
        ...(canViewOrders
          ? [{ title: "Đơn hàng", url: "/orders", icon: ReceiptText }]
          : []),
      ],
    },
    {
      title: "Sản phẩm & Kho",
      icon: Boxes,
      children: [
        ...(canViewCatalog ? [{ title: "Sản phẩm", url: "/products", icon: Boxes }] : []),
        ...(canViewSuppliers ? [{ title: "Nhà cung cấp", url: "/suppliers", icon: Store }] : []),
        ...(canViewStock ? [{ title: "Phiếu nhập", url: "/purchase-orders", icon: Truck }] : []),
        ...(canViewPromotions
          ? [{ title: "Khuyến mãi", url: "/promotions", icon: BadgePercent }]
          : []),
        ...(canViewStock ? [{ title: "Kho", url: "/stocks", icon: PackageSearch }] : []),
      ],
    },
    {
      title: "Tài chính",
      icon: Wallet,
      children: canViewCashflow ? [{ title: "Dòng tiền", url: "/cashflow", icon: Wallet }] : [],
    },
    {
      title: "Quản trị hệ thống",
      icon: ShieldCheck,
      children: [
        { title: "Tài liệu", url: "/settings/documents", icon: BookText },
        ...(canViewSystemOrganization
          ? [{ title: "Tổ chức", url: "/settings/organization", icon: Building2 }]
          : []),
        { title: "Cài đặt", url: "/settings/configuration", icon: Settings2 },
        { title: "Tài khoản", url: "/settings/account", icon: UserRoundCog },
        ...(canViewApiKeys
          ? [{ title: "API keys", url: "/system/api-keys", icon: ShieldCheck }]
          : []),
      ],
    },
  ].filter((hub) => hub.url || (hub.children?.length ?? 0) > 0);

  const teams = orgs?.length
    ? orgs.map((org) => ({
        id: org.id,
        name: org.name,
        logo: GalleryVerticalEnd,
        plan: "Không gian làm việc",
      }))
    : [
        {
          id: "trevo",
          name: "Trevo",
          logo: GalleryVerticalEnd,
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
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
