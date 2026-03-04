import * as React from "react";
import {
  Building2,
  PieChart,
  Users,
  BookOpen,
  Settings,
  LogOut,
  ChevronUp,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useNavigate } from "react-router-dom";

const items = [
  {
    title: "Dashboard",
    url: "/",
    icon: PieChart,
  },
  {
    title: "Students",
    url: "/students",
    icon: Users,
  },
  {
    title: "Classes",
    url: "/classes",
    icon: BookOpen,
  },
  {
    title: "Settings",
    url: "/settings",
    icon: Settings,
  },
];

export function AppSidebar() {
  const { data: session } = authClient.useSession();
  const { data: activeOrg } = authClient.useActiveOrganization();
  const { data: orgs } = authClient.useListOrganizations();
  const navigate = useNavigate();

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-border/50 p-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="w-full justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground overflow-hidden">
                  {activeOrg?.logo ? (
                    <img
                      src={activeOrg.logo}
                      alt={activeOrg.name}
                      className="h-full w-full object-cover bg-white"
                    />
                  ) : (
                    <Building2 className="h-4 w-4" />
                  )}
                </div>
                <div className="flex flex-col gap-0.5 leading-none px-1">
                  <span className="font-semibold line-clamp-1">
                    {activeOrg?.name || "Workspace"}
                  </span>
                  <span className="text-xs text-muted-foreground line-clamp-1">
                    {activeOrg?.slug || "Select plan"}
                  </span>
                </div>
              </div>
              <ChevronUp className="h-4 w-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[--radix-dropdown-menu-trigger-width]"
            align="start"
          >
            {orgs?.map((org) => (
              <DropdownMenuItem
                key={org.id}
                onClick={() => {
                  authClient.organization
                    .setActive({ organizationId: org.id })
                    .then(() => {
                      window.location.reload();
                    });
                }}
                className="py-2"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-sm bg-muted mr-2 overflow-hidden shrink-0 border">
                  {org.logo ? (
                    <img
                      src={org.logo}
                      alt={org.name}
                      className="h-full w-full object-cover bg-white"
                    />
                  ) : (
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <span className="font-medium line-clamp-1">{org.name}</span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem onClick={() => navigate("/onboarding")}>
              <span className="text-primary font-medium">
                + Create new workspace
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={item.title}>
                    <a href={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-border/50 p-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton className="w-full justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-xs uppercase">
                      {session?.user?.name?.charAt(0) || "U"}
                    </div>
                    <span className="font-medium truncate">
                      {session?.user?.name}
                    </span>
                  </div>
                  <ChevronUp className="h-4 w-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                className="w-[--radix-dropdown-menu-trigger-width]"
              >
                <DropdownMenuItem
                  onClick={async () => {
                    await authClient.signOut();
                    // Perform a full refresh to clear browser memory cache
                    // and ensure the next user doesn't inherit leftover state
                    window.location.href = "/login";
                  }}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
