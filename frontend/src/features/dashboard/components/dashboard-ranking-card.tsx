import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type DashboardRankingRow = {
  key: string;
  name: string;
  value: string;
};

type DashboardRankingCardProps = {
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon: LucideIcon;
  valueLabel: string;
  rows: DashboardRankingRow[];
  onRowClick?: (key: string) => void;
};

export function DashboardRankingCard({
  title,
  description,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  valueLabel,
  rows,
  onRowClick,
}: DashboardRankingCardProps) {
  return (
    <Card className="border-border shadow-sm shadow-black/[0.02]">
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription className="text-sm">{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState
            icon={emptyIcon}
            title={emptyTitle}
            description={emptyDescription}
            className="min-h-[180px]"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{title}</TableHead>
                <TableHead className="text-right">{valueLabel}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row.key}
                  className={onRowClick ? "cursor-pointer transition-colors hover:bg-muted/30" : undefined}
                  onClick={onRowClick ? () => onRowClick(row.key) : undefined}
                >
                  <TableCell className="font-medium underline-offset-2">{row.name}</TableCell>
                  <TableCell className="text-right">{row.value}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
