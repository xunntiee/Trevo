import * as React from "react";
import {
  Boxes,
  GalleryVerticalEnd,
  LayoutDashboard,
  PackagePlus,
  PackageSearch,
  PlusCircle,
  ReceiptText,
  ScanLine,
  Shapes,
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
    title: "San Pham & Kho",
    icon: Boxes,
    children: [
      { title: "San pham", url: "/products", icon: Boxes },
      { title: "Danh muc", url: "/categories", icon: Shapes },
      { title: "Kho", url: "/stocks", icon: PackageSearch },
      { title: "Don hang", url: "/orders", icon: ReceiptText },
    ],
  },
];

const quickActions: NavLeafItem[] = [
  {
    title: "Them san pham",
    url: "/products",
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

