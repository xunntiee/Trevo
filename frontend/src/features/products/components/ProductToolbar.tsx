import { FilterX, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

type ProductToolbarProps = {
  searchKeyword: string;
  onSearchChange: (value: string) => void;
  activeOnly: boolean;
  onActiveOnlyChange: (value: boolean) => void;
  onCreateProduct: () => void;
  onResetFilters: () => void;
  selectedCategoryName?: string | null;
  productCount: number;
  canCreateProduct: boolean;
};

export function ProductToolbar({
  searchKeyword,
  onSearchChange,
  activeOnly,
  onActiveOnlyChange,
  onCreateProduct,
  onResetFilters,
  selectedCategoryName,
  productCount,
  canCreateProduct,
}: ProductToolbarProps) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Bộ lọc sản phẩm</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {selectedCategoryName
                ? `${productCount} sản phẩm trong ${selectedCategoryName}`
                : `${productCount} sản phẩm trong danh mục`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={onResetFilters}>
              <FilterX className="mr-2 size-4" />
              Đặt lại bộ lọc
            </Button>
            <Button onClick={onCreateProduct} disabled={!canCreateProduct}>
              <Plus className="mr-2 size-4" />
              Sản phẩm mới
            </Button>
          </div>
        </div>

        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_260px]">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchKeyword}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Tìm theo tên, SKU hoặc mã vạch"
              aria-label="Tìm kiếm sản phẩm"
              className="pl-9"
            />
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/10 px-3 py-2 text-sm">
            <Checkbox
              checked={activeOnly}
              onCheckedChange={(checked) => onActiveOnlyChange(checked === true)}
            />
            Đang bán
          </label>
        </div>
      </CardContent>
    </Card>
  );
}
