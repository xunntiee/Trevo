import * as React from "react";
import {
  Boxes,
  GalleryVerticalEnd,
  LayoutDashboard,
  PackagePlus,
  PackageSearch,
  PlusCircle,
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
    title: "Tổng Quan",
    icon: LayoutDashboard,
    url: "/",
  },
  {
    title: "Sản Phẩm & Kho",
    icon: Boxes,
    children: [
      { title: "Sản phẩm", url: "/products", icon: Boxes },
      { title: "Danh mục", url: "/categories", icon: Shapes },
      { title: "Kho", url: "/stocks", icon: PackageSearch },
    ],
  },
];

const quickActions: NavLeafItem[] = [
  {
    title: "Thêm sản phẩm",
    url: "/products",
    icon: PlusCircle,
  },
  {
    title: "Thêm danh mục",
    url: "/categories",
    icon: PackagePlus,
  },
  {
    title: "Nhập kho",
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
