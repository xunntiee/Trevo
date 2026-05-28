import { AlertCircle, Info, type LucideIcon } from "lucide-react";
import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

type StatePanelProps = {
  title?: string;
  message: ReactNode;
  tone?: "default" | "danger";
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
};

const toneStyles: Record<NonNullable<StatePanelProps["tone"]>, string> = {
  default: "border-border/70 bg-muted/15 text-foreground",
  danger: "border-destructive/20 bg-destructive/5 text-destructive",
};

export function StatePanel({
  title,
  message,
  tone = "default",
  icon: Icon = tone === "danger" ? AlertCircle : Info,
  action,
  className,
}: StatePanelProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-4 text-sm",
        toneStyles[tone],
        className,
      )}
    >
      <div className="rounded-full bg-background/80 p-2 shadow-sm">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-medium text-foreground">{title}</p> : null}
        <div className={tone === "danger" ? "" : "text-muted-foreground"}>{message}</div>
        {action ? <div className="pt-2">{action}</div> : null}
      </div>
    </div>
  );
}
