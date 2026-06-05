import { useState } from "react";
import { CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

type DateRange = { from: Date; to: Date };

type DashboardDateRangePickerProps = {
  /** Khoảng tuỳ chỉnh đang được áp dụng (null = chưa dùng tuỳ chỉnh) */
  value: DateRange | null;
  onChange: (range: DateRange | null) => void;
};

function toInputValue(date: Date) {
  // Format YYYY-MM-DD cho input[type=date]
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayStr() {
  return toInputValue(new Date());
}

export function DashboardDateRangePicker({ value, onChange }: DashboardDateRangePickerProps) {
  const [open, setOpen] = useState(false);

  // Draft bên trong dialog — chỉ commit khi bấm "Áp dụng"
  const [draftFrom, setDraftFrom] = useState(() =>
    value ? toInputValue(value.from) : toInputValue(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  );
  const [draftTo, setDraftTo] = useState(() =>
    value ? toInputValue(value.to) : todayStr()
  );
  const [error, setError] = useState<string | null>(null);

  const handleOpen = (nextOpen: boolean) => {
    if (nextOpen) {
      // Reset draft về giá trị hiện tại mỗi lần mở
      setDraftFrom(value ? toInputValue(value.from) : toInputValue(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
      setDraftTo(value ? toInputValue(value.to) : todayStr());
      setError(null);
    }
    setOpen(nextOpen);
  };

  const handleApply = () => {
    if (!draftFrom || !draftTo) {
      setError("Vui lòng chọn cả ngày bắt đầu và ngày kết thúc.");
      return;
    }
    const from = new Date(`${draftFrom}T00:00:00`);
    const to = new Date(`${draftTo}T00:00:00`);
    if (from > to) {
      setError("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
      return;
    }
    const diffDays = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
    if (diffDays > 366) {
      setError("Khoảng thời gian tối đa là 366 ngày.");
      return;
    }
    setError(null);
    onChange({ from, to });
    setOpen(false);
  };

  const handleClear = () => {
    onChange(null);
    setOpen(false);
  };

  const isActive = Boolean(value);

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <Button
          variant={isActive ? "secondary" : "outline"}
          size="sm"
          className={
            "gap-2 rounded-xl border " +
            (isActive ? "border-border bg-muted shadow-none" : "border-border")
          }
        >
          <CalendarRange className="size-4" />
          {isActive ? "Tuỳ chỉnh ✓" : "Tuỳ chỉnh..."}
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Chọn khoảng thời gian</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="date-range-from">Từ ngày</Label>
            <Input
              id="date-range-from"
              type="date"
              value={draftFrom}
              max={draftTo || todayStr()}
              onChange={(e) => {
                setDraftFrom(e.target.value);
                setError(null);
              }}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="date-range-to">Đến ngày</Label>
            <Input
              id="date-range-to"
              type="date"
              value={draftTo}
              min={draftFrom}
              max={todayStr()}
              onChange={(e) => {
                setDraftTo(e.target.value);
                setError(null);
              }}
            />
          </div>

          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}

          <p className="text-xs text-muted-foreground">
            Kỳ so sánh sẽ được tính tự động với cùng độ dài ngay trước khoảng đã chọn.
          </p>
        </div>

        <DialogFooter className="gap-2">
          {isActive ? (
            <Button variant="ghost" size="sm" onClick={handleClear} className="mr-auto">
              Xoá bộ lọc
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
            Huỷ
          </Button>
          <Button size="sm" onClick={handleApply}>
            Áp dụng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
