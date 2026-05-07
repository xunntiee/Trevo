import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness, ContactRound, ShieldCheck, UserCog } from "lucide-react";
import { useApiContext } from "@/hooks/use-api-context";
import { getApiErrorMessage, listWorkspaceMembers } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function WorkspaceSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <div className="space-y-2">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-32 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-2xl" />
    </div>
  );
}

export default function WorkspaceMembersPage() {
  const { context, isPending } = useApiContext();

  const membersQuery = useQuery({
    queryKey: ["workspace-members", context?.organizationId, "summary"],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listWorkspaceMembers(context);
    },
    enabled: Boolean(context),
  });

  if (isPending || membersQuery.isLoading) {
    return <WorkspaceSkeleton />;
  }

  if (!context) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-destructive">
          Missing workspace context. Please select an organization first.
        </p>
      </div>
    );
  }

  if (membersQuery.isError) {
    return (
      <Card className="mt-4">
        <CardContent className="py-8">
          <p className="text-sm text-destructive">{getApiErrorMessage(membersQuery.error)}</p>
        </CardContent>
      </Card>
    );
  }

  const members = membersQuery.data ?? [];
  const ownerCount = members.filter((item) => item.role === "owner").length;
  const memberCount = members.filter((item) => item.role === "member").length;
  const totalAssignedOrders = members.reduce(
    (sum, item) => sum + (item.assignedOrderCount ?? 0),
    0,
  );

  return (
    <div className="space-y-4 py-4">
      <div>
        <h2 className="text-2xl font-semibold">Workspace members</h2>
        <p className="text-sm text-muted-foreground">
          Review role coverage and assignment load before a serious demo or internal handoff.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          icon={ShieldCheck}
          label="Owners"
          value={String(ownerCount)}
          hint="Users with full organization access"
        />
        <StatCard
          icon={UserCog}
          label="Members"
          value={String(memberCount)}
          hint="Internal staff with scoped permissions"
        />
        <StatCard
          icon={BriefcaseBusiness}
          label="Assigned orders"
          value={String(totalAssignedOrders)}
          hint="Current order workload across the team"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Member directory</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Job title</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Assigned customers</TableHead>
                <TableHead className="text-right">Assigned orders</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => (
                <TableRow key={member.memberId}>
                  <TableCell>
                    <div className="space-y-1">
                      <p className="font-medium">{member.name}</p>
                      <p className="text-sm text-muted-foreground">{member.email}</p>
                      {member.memberCode ? (
                        <p className="text-xs text-muted-foreground">{member.memberCode}</p>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>{member.departmentName ?? "-"}</TableCell>
                  <TableCell>{member.jobTitle ?? member.jobRoleName ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant={member.role === "owner" ? "default" : "secondary"}>
                      {member.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{member.assignedCustomerCount ?? 0}</TableCell>
                  <TableCell className="text-right">{member.assignedOrderCount ?? 0}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {members.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">
              No workspace members were found for this organization.
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-muted/15">
        <CardContent className="flex items-start gap-3 p-5">
          <ContactRound className="mt-0.5 size-5 text-muted-foreground" />
          <div className="space-y-1 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Demo note</p>
            <p>
              This page focuses on visibility, not full member administration. It is enough for a serious
              demo because it shows who owns the workspace, who handles customers, and who carries order workload.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof ShieldCheck;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-2 text-3xl font-semibold">{value}</p>
          </div>
          <div className="rounded-full bg-muted p-3">
            <Icon className="size-5" />
          </div>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
