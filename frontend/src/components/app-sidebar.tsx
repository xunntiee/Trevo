import * as React from "react";
import {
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
import { authClient } from "@/lib/auth-client";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: orgs } = authClient.useListOrganizations();
  const { can } = useWorkspaceAccess();

  const canViewDashboard =
    can("order", "view") &&
    can("customer", "view") &&
    can("product", "view") &&
    can("cashflow", "view");
  const canViewCustomers = can("customer", "view");
  const canViewOrders = can("order", "view");
  const canViewCatalog = can("product", "view") && can("category", "view");
  const canViewStock = can("stock", "view") && can("product", "view");
  const canViewCashflow = can("cashflow", "view");
  const canViewSystemOrganization =
    can("organization", "view") ||
    can("organization", "update") ||
    can("member", "view") ||
    can("member", "update") ||
    can("department", "view") ||
    can("jobRole", "view");
  const canViewApiKeys = can("apiKey", "view") || can("apiKey", "create") || can("apiKey", "update");

  const hubs: NavHub[] = [
    ...(canViewDashboard
      ? [
          {
            title: "Tong Quan",
            icon: LayoutDashboard,
            url: "/",
          } satisfies NavHub,
        ]
      : []),
    {
      title: "Kinh Doanh",
      icon: ReceiptText,
      children: [
        ...(canViewCustomers ? [{ title: "Khach hang", url: "/customers", icon: ContactRound }] : []),
        ...(canViewOrders ? [{ title: "Don hang", url: "/orders", icon: ReceiptText }] : []),
      ],
    },
    {
      title: "San Pham & Kho",
      icon: Boxes,
      children: [
        ...(canViewCatalog ? [{ title: "San pham", url: "/products", icon: Boxes }] : []),
        ...(canViewStock ? [{ title: "Kho", url: "/stocks", icon: PackageSearch }] : []),
      ],
    },
    {
      title: "Tai chinh",
      icon: Wallet,
      children: canViewCashflow ? [{ title: "Cashflow", url: "/cashflow", icon: Wallet }] : [],
    },
    {
      title: "Quan tri he thong",
      icon: ShieldCheck,
      children: [
        { title: "Tai lieu", url: "/settings/documents", icon: BookText },
        ...(canViewSystemOrganization
          ? [{ title: "To chuc", url: "/settings/organization", icon: Building2 }]
          : []),
        { title: "Cai dat", url: "/settings/configuration", icon: Settings2 },
        { title: "Tai khoan", url: "/settings/account", icon: UserRoundCog },
        ...(canViewApiKeys ? [{ title: "API keys", url: "/system/api-keys", icon: ShieldCheck }] : []),
      ],
    },
  ].filter((hub) => hub.url || (hub.children?.length ?? 0) > 0);

  const teams = orgs?.length
    ? orgs.map((org) => ({
        id: org.id,
        name: org.name,
        logo: GalleryVerticalEnd,
        plan: "Workspace",
      }))
    : [
        {
          id: "trevo",
          name: "Trevo",
          logo: GalleryVerticalEnd,
          plan: "Workspace",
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
