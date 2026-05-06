import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { Category, Product } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProductFormValues } from "../hooks/useProductLogic";
import { productFormSchema } from "../schema";

type ProductFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  product: Product | null;
  isPending?: boolean;
  onSubmit: (values: ProductFormValues) => Promise<void>;
};

export function ProductFormDialog({
  open,
  onOpenChange,
  categories,
  product,
  isPending = false,
  onSubmit,
}: ProductFormDialogProps) {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [unit, setUnit] = useState("piece");
  const [categoryId, setCategoryId] = useState("none");
  const [salePrice, setSalePrice] = useState("0");
  const [costPrice, setCostPrice] = useState("0");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) {
      return;
    }

    setName(product?.name ?? "");
    setSku(product?.sku ?? "");
    setUnit(product?.unit ?? "piece");
    setCategoryId(product?.categoryId ?? "none");
    setSalePrice(`${product?.salePrice ?? 0}`);
    setCostPrice(`${product?.costPrice ?? 0}`);
    setFieldErrors({});
  }, [open, product]);

  async function handleSubmit() {
    const parsed = productFormSchema.safeParse({
      name,
      sku,
      unit,
      categoryId: categoryId === "none" ? null : categoryId,
      salePrice: Number(salePrice),
      costPrice: Number(costPrice),
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});

    try {
      await onSubmit(parsed.data);
    } catch {
      return;
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{product ? "Edit product" : "Create product"}</DialogTitle>
          <DialogDescription>
            Keep product information precise so orders, stock, and reporting stay reliable.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="product-name">Name</Label>
            <Input
              id="product-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Example: Matcha bottle 350ml"
            />
            {fieldErrors.name ? (
              <p className="text-xs text-destructive">{fieldErrors.name}</p>
            ) : null}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-sku">SKU</Label>
              <Input
                id="product-sku"
                value={sku}
                onChange={(event) => setSku(event.target.value)}
                placeholder="Optional internal code"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-unit">Unit</Label>
              <Input
                id="product-unit"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
                placeholder="piece, box, bottle..."
              />
              {fieldErrors.unit ? (
                <p className="text-xs text-destructive">{fieldErrors.unit}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-category">Category</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger id="product-category">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No category</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldErrors.categoryId ? (
              <p className="text-xs text-destructive">{fieldErrors.categoryId}</p>
            ) : null}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-cost-price">Cost price</Label>
              <Input
                id="product-cost-price"
                type="number"
                min={0}
                value={costPrice}
                onChange={(event) => setCostPrice(event.target.value)}
              />
              {fieldErrors.costPrice ? (
                <p className="text-xs text-destructive">{fieldErrors.costPrice}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-sale-price">Sale price</Label>
              <Input
                id="product-sale-price"
                type="number"
                min={0}
                value={salePrice}
                onChange={(event) => setSalePrice(event.target.value)}
              />
              {fieldErrors.salePrice ? (
                <p className="text-xs text-destructive">{fieldErrors.salePrice}</p>
              ) : null}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={
              isPending ||
              Number.isNaN(Number(salePrice)) ||
              Number.isNaN(Number(costPrice))
            }
            onClick={() => void handleSubmit()}
          >
            {isPending ? (
              <>
                <LoaderCircle className="mr-2 size-4 animate-spin" />
                Saving...
              </>
            ) : product ? (
              "Save product"
            ) : (
              "Create product"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
