import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SegmentedOption = {
  key: string;
  label: string;
};

type SegmentedGroupProps = {
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
};

export function SegmentedGroup({ options, value, onChange }: SegmentedGroupProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-1">
      {options.map((option) => (
        <Button
          key={option.key}
          variant={value === option.key ? "secondary" : "ghost"}
          size="sm"
          className={cn(
            "rounded-lg px-4",
            value === option.key && "border border-border bg-muted shadow-none",
          )}
          onClick={() => onChange(option.key)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}
