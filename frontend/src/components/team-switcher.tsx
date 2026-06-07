import * as React from "react";
import { ChevronsUpDown, Plus } from "lucide-react";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

type TeamOption = {
  id: string;
  name: string;
  logoUrl?: string | null;
  icon: React.ElementType;
  plan: string;
};

function WorkspaceLogo({
  name,
  logoUrl,
  icon: Icon,
  className,
  iconClassName,
}: {
  name: string;
  logoUrl?: string | null;
  icon: React.ElementType;
  className?: string;
  iconClassName?: string;
}) {
  const [imageFailed, setImageFailed] = React.useState(false);

  React.useEffect(() => {
    setImageFailed(false);
  }, [logoUrl]);

  if (logoUrl && !imageFailed) {
    return (
      <div className={cn("overflow-hidden rounded-lg border bg-background", className)}>
        <img
          src={logoUrl}
          alt={name}
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground",
        className,
      )}
    >
      <Icon className={cn("size-4", iconClassName)} />
    </div>
  );
}

export function TeamSwitcher({ teams }: { teams: TeamOption[] }) {
  const { isMobile } = useSidebar();
  const { data: activeOrg } = authClient.useActiveOrganization();
  const fallbackTeam = teams.find((team) => team.id === activeOrg?.id) ?? teams[0];
  const activeTeam = React.useMemo(() => {
    if (!fallbackTeam) {
      return null;
    }

    if (!activeOrg) {
      return fallbackTeam;
    }

    return {
      ...fallbackTeam,
      name: activeOrg.name ?? fallbackTeam.name,
      logoUrl: activeOrg.logo ?? fallbackTeam.logoUrl,
    };
  }, [activeOrg, fallbackTeam]);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [orgName, setOrgName] = React.useState("");
  const [orgSlug, setOrgSlug] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  React.useEffect(() => {
    if (!createOpen) {
      return;
    }

    setOrgName("");
    setOrgSlug("");
  }, [createOpen]);

  React.useEffect(() => {
    setOrgSlug(
      orgName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, ""),
    );
  }, [orgName]);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!orgName.trim()) {
      return;
    }

    setCreating(true);

    try {
      const { data, error } = await authClient.organization.create({
        name: orgName.trim(),
        slug: orgSlug.trim(),
      });

      if (error) {
        showError(error.message || "Không thể tạo tổ chức");
        return;
      }

      if (data) {
        await authClient.organization.setActive({ organizationId: data.id });
        showSuccess("Đã tạo tổ chức mới");
        setCreateOpen(false);
        window.location.href = "/";
      }
    } catch {
      showError("Đã xảy ra lỗi");
    } finally {
      setCreating(false);
    }
  };

  if (!activeTeam) {
    return null;
  }

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              >
                <WorkspaceLogo
                  name={activeTeam.name}
                  logoUrl={activeTeam.logoUrl}
                  icon={activeTeam.icon}
                  className="size-8"
                />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">{activeTeam.name}</span>
                  <span className="truncate text-xs">{activeTeam.plan}</span>
                </div>
                <ChevronsUpDown className="ml-auto" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
              align="start"
              side={isMobile ? "bottom" : "right"}
              sideOffset={4}
            >
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                Tổ chức
              </DropdownMenuLabel>
              {teams.map((team, index) => (
                <DropdownMenuItem
                  key={team.id}
                  onClick={() => {
                    void authClient.organization.setActive({
                      organizationId: team.id,
                    });
                  }}
                  className="gap-2 p-2"
                >
                  <WorkspaceLogo
                    name={team.name}
                    logoUrl={team.logoUrl}
                    icon={team.icon}
                    className="size-6 rounded-sm"
                    iconClassName="size-3.5 shrink-0"
                  />
                  <span className="flex-1">{team.name}</span>
                  <DropdownMenuShortcut>Cmd {index + 1}</DropdownMenuShortcut>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 p-2" onClick={() => setCreateOpen(true)}>
                <div className="flex size-6 items-center justify-center rounded-md border bg-background">
                  <Plus className="size-4" />
                </div>
                <span className="font-medium text-muted-foreground">Thêm tổ chức</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tạo tổ chức mới</DialogTitle>
            <DialogDescription>
              Thiết lập không gian làm việc mới cho tổ chức của bạn.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-org-name">Tên tổ chức</Label>
              <Input
                id="new-org-name"
                placeholder="VD: Công ty ABC"
                value={orgName}
                onChange={(event) => setOrgName(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-org-slug">Đường dẫn URL</Label>
              <Input
                id="new-org-slug"
                placeholder="cong-ty-abc"
                value={orgSlug}
                onChange={(event) => setOrgSlug(event.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={creating || !orgName.trim()}>
                {creating ? "Đang tạo..." : "Tạo tổ chức"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
