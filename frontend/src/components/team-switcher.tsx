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

export function TeamSwitcher({
  teams,
}: {
  teams: {
    id: string;
    name: string;
    logo: React.ElementType;
    plan: string;
  }[];
}) {
  const { isMobile } = useSidebar();
  const { data: activeOrg } = authClient.useActiveOrganization();
  const activeTeam = teams.find((team) => team.id === activeOrg?.id) ?? teams[0];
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
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <activeTeam.logo className="size-4" />
                </div>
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
                    authClient.organization.setActive({
                      organizationId: team.id,
                    });
                  }}
                  className="gap-2 p-2"
                >
                  <div className="flex size-6 items-center justify-center rounded-sm border">
                    <team.logo className="size-4 shrink-0" />
                  </div>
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
