import { ChevronRight, type LucideIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";

export type NavLeafItem = {
  title: string;
  url: string;
  icon: LucideIcon;
};

export type NavHub = {
  title: string;
  icon: LucideIcon;
  url?: string;
  children?: NavLeafItem[];
};

type NavMainProps = {
  hubs: NavHub[];
  quickActions: NavLeafItem[];
};

function isUrlActive(pathname: string, url: string) {
  if (url === "/") {
    return pathname === "/";
  }
  return pathname === url || pathname.startsWith(`${url}/`);
}

export function NavMain({ hubs, quickActions }: NavMainProps) {
  const location = useLocation();

  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel>Dieu huong</SidebarGroupLabel>
        <SidebarMenu>
          {hubs.map((hub) => {
            if (hub.url) {
              const isActive = isUrlActive(location.pathname, hub.url);
              return (
                <SidebarMenuItem key={hub.title}>
                  <SidebarMenuButton asChild isActive={isActive} tooltip={hub.title}>
                    <NavLink to={hub.url}>
                      <hub.icon />
                      <span>{hub.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            }

            const isHubActive =
              hub.children?.some((child) => isUrlActive(location.pathname, child.url)) ?? false;

            return (
              <Collapsible
                key={`${hub.title}-${location.pathname}`}
                className="group/collapsible"
                defaultOpen={isHubActive}
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton isActive={isHubActive} tooltip={hub.title}>
                      <hub.icon />
                      <span>{hub.title}</span>
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuAction className="data-[state=open]:rotate-90">
                      <ChevronRight />
                      <span className="sr-only">Toggle</span>
                    </SidebarMenuAction>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {hub.children?.map((child) => (
                        <SidebarMenuSubItem key={child.url}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={isUrlActive(location.pathname, child.url)}
                          >
                            <NavLink to={child.url}>{child.title}</NavLink>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            );
          })}
        </SidebarMenu>
      </SidebarGroup>

      <SidebarGroup>
        <SidebarGroupLabel>Thao tac nhanh</SidebarGroupLabel>
        <SidebarMenu>
          {quickActions.map((action) => (
            <SidebarMenuItem key={action.url}>
              <SidebarMenuButton asChild tooltip={action.title}>
                <NavLink to={action.url}>
                  <action.icon />
                  <span>{action.title}</span>
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroup>
    </>
  );
}
