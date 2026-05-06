import * as React from "react";
import {
  Boxes,
  BookText,
  Building2,
  ContactRound,
  GalleryVerticalEnd,
  KeyRound,
  LayoutDashboard,
  PackagePlus,
  PackageSearch,
  PlusCircle,
  ReceiptText,
  ScanLine,
  Settings2,
  ShieldCheck,
  UserRoundCog,
  Wallet,
} from "lucide-react";
import { NavMain, type NavHub, type NavLeafItem } from "@/components/nav-main";
import { TeamSwitcher } from "@/components/team-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";
import { authClient } from "@/lib/auth-client";

const hubs: NavHub[] = [
  {
    title: "Tong Quan",
    icon: LayoutDashboard,
    url: "/",
  },
  {
    title: "Kinh Doanh",
    icon: ReceiptText,
    children: [
      { title: "Khach hang", url: "/customers", icon: ContactRound },
      { title: "Don hang", url: "/orders", icon: ReceiptText },
    ],
  },
  {
    title: "San Pham & Kho",
    icon: Boxes,
    children: [
      { title: "San pham", url: "/products", icon: Boxes },
      { title: "Kho", url: "/stocks", icon: PackageSearch },
    ],
  },
  {
    title: "Tai chinh",
    icon: Wallet,
    children: [{ title: "Cashflow", url: "/cashflow", icon: Wallet }],
  },
  {
    title: "Quan tri he thong",
    icon: ShieldCheck,
    children: [
      { title: "Tai lieu", url: "/settings/documents", icon: BookText },
      { title: "To chuc", url: "/settings/organization", icon: Building2 },
      { title: "Cai dat", url: "/settings/configuration", icon: Settings2 },
      { title: "Tai khoan", url: "/settings/account", icon: UserRoundCog },
    ],
  },
];

const quickActions: NavLeafItem[] = [
  {
    title: "Tao don hang",
    url: "/orders/new",
    icon: PlusCircle,
  },
  {
    title: "Them danh muc",
    url: "/categories",
    icon: PackagePlus,
  },
  {
    title: "Nhap kho",
    url: "/stocks",
    icon: ScanLine,
  },
  {
    title: "API Keys",
    url: "/system/api-keys",
    icon: KeyRound,
  },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: orgs } = authClient.useListOrganizations();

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
        <NavMain hubs={hubs} quickActions={quickActions} />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
