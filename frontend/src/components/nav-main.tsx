import { ChevronRight, type LucideIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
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
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
};

function isUrlActive(pathname: string, url: string) {
  if (url === "/") {
    return pathname === "/";
  }
  return pathname === url || pathname.startsWith(`${url}/`);
}

export function NavMain({ hubs }: NavMainProps) {
  const location = useLocation();
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Điều hướng</SidebarGroupLabel>
      <SidebarMenu>
        {hubs.map((hub) => {
          const isHubActive =
            hub.children?.some((child) => isUrlActive(location.pathname, child.url)) ?? false;

          if (hub.url) {
            const isActive = isUrlActive(location.pathname, hub.url);
            return (
              <SidebarMenuItem key={hub.title}>
                <SidebarMenuButton
                  asChild
                  isActive={isActive}
                  tooltip={hub.title}
                  className={cn(
                    "transition-all duration-200 relative",
                    isActive && "font-semibold bg-sidebar-accent/80 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-r-full before:bg-primary"
                  )}
                >
                  <NavLink to={hub.url} className={cn("transition-colors", isActive && "text-foreground")}>
                    <hub.icon className={cn("transition-colors", isActive && "text-primary")} />
                    <span>{hub.title}</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          }

          if (isCollapsed) {
            return (
              <SidebarMenuItem key={hub.title}>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <SidebarMenuButton
                      isActive={isHubActive}
                      tooltip={hub.title}
                      className={cn(
                        "transition-all duration-200",
                        isHubActive && "font-semibold bg-sidebar-accent/30 text-foreground"
                      )}
                    >
                      <hub.icon className={cn("transition-colors", isHubActive && "text-primary")} />
                      <span>{hub.title}</span>
                    </SidebarMenuButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="right"
                    align="start"
                    sideOffset={8}
                    className="min-w-48 rounded-lg p-1"
                  >
                    <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground border-b border-border/50 mb-1">
                      {hub.title}
                    </div>
                    {hub.children?.map((child) => {
                      const isChildActive = isUrlActive(location.pathname, child.url);
                      return (
                        <DropdownMenuItem key={child.url} asChild>
                          <NavLink
                            to={child.url}
                            className={cn(
                              "flex items-center gap-2 w-full transition-colors rounded-md px-2 py-1.5 text-sm",
                              isChildActive
                                ? "bg-sidebar-accent text-foreground font-semibold"
                                : "text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {child.icon && <child.icon className="size-4 shrink-0 text-muted-foreground" />}
                            <span>{child.title}</span>
                          </NavLink>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            );
          }

          return (
            <Collapsible
              key={`${hub.title}-${location.pathname}`}
              className="group/collapsible"
              defaultOpen={isHubActive}
            >
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton
                    isActive={isHubActive}
                    tooltip={hub.title}
                    className={cn(
                      "transition-all duration-200",
                      isHubActive && "font-semibold bg-sidebar-accent/30 text-foreground"
                    )}
                  >
                    <hub.icon className={cn("transition-colors", isHubActive && "text-primary")} />
                    <span>{hub.title}</span>
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleTrigger asChild>
                  <SidebarMenuAction className="data-[state=open]:rotate-90">
                    <ChevronRight />
                    <span className="sr-only">Mở rộng</span>
                  </SidebarMenuAction>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {hub.children?.map((child) => {
                      const isChildActive = isUrlActive(location.pathname, child.url);
                      return (
                        <SidebarMenuSubItem key={child.url}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={isChildActive}
                            className={cn(
                              "transition-all duration-150 relative pl-4",
                              isChildActive && "font-medium text-foreground bg-sidebar-accent/60 before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[2px] before:rounded-r-full before:bg-primary"
                            )}
                          >
                            <NavLink to={child.url} className="flex items-center gap-2">
                              {child.icon && <child.icon className="size-3.5 opacity-70" />}
                              <span>{child.title}</span>
                            </NavLink>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      );
                    })}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
