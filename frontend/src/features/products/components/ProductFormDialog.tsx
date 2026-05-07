import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { Category, Product } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Textarea } from "@/components/ui/textarea";
import type { ProductFormValues } from "../hooks/useProductLogic";
import { productFormSchema } from "../schema";

function toDateTimeLocalValue(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  return value.slice(0, 16);
}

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
  const [barcode, setBarcode] = useState("");
  const [brand, setBrand] = useState("");
  const [unit, setUnit] = useState("piece");
  const [categoryId, setCategoryId] = useState("none");
  const [imageUrl, setImageUrl] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [salePrice, setSalePrice] = useState("0");
  const [listPrice, setListPrice] = useState("0");
  const [currentSellingPrice, setCurrentSellingPrice] = useState("0");
  const [promoPrice, setPromoPrice] = useState("");
  const [promoStartAt, setPromoStartAt] = useState("");
  const [promoEndAt, setPromoEndAt] = useState("");
  const [costPrice, setCostPrice] = useState("0");
  const [minOrderQty, setMinOrderQty] = useState("1");
  const [orderQtyStep, setOrderQtyStep] = useState("1");
  const [lowStockThreshold, setLowStockThreshold] = useState("");
  const [reorderPoint, setReorderPoint] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) {
      return;
    }

    setName(product?.name ?? "");
    setSku(product?.sku ?? "");
    setBarcode(product?.barcode ?? "");
    setBrand(product?.brand ?? "");
    setUnit(product?.unit ?? "piece");
    setCategoryId(product?.categoryId ?? "none");
    setImageUrl(product?.imageUrl ?? "");
    setShortDescription(product?.shortDescription ?? "");
    setDescription(product?.description ?? "");
    setSalePrice(`${product?.salePrice ?? 0}`);
    setListPrice(`${product?.listPrice ?? product?.salePrice ?? 0}`);
    setCurrentSellingPrice(`${product?.currentSellingPrice ?? product?.salePrice ?? 0}`);
    setPromoPrice(product?.promoPrice != null ? `${product.promoPrice}` : "");
    setPromoStartAt(toDateTimeLocalValue(product?.promoStartAt));
    setPromoEndAt(toDateTimeLocalValue(product?.promoEndAt));
    setCostPrice(`${product?.costPrice ?? 0}`);
    setMinOrderQty(`${product?.minOrderQty ?? 1}`);
    setOrderQtyStep(`${product?.orderQtyStep ?? 1}`);
    setLowStockThreshold(
      product?.lowStockThreshold != null ? `${product.lowStockThreshold}` : ""
    );
    setReorderPoint(product?.reorderPoint != null ? `${product.reorderPoint}` : "");
    setIsPublic(product?.isPublic ?? true);
    setIsFeatured(product?.isFeatured ?? false);
    setFieldErrors({});
  }, [open, product]);

  async function handleSubmit() {
    const parsed = productFormSchema.safeParse({
      name,
      sku,
      barcode,
      brand,
      unit,
      categoryId: categoryId === "none" ? null : categoryId,
      imageUrl,
      shortDescription,
      description,
      salePrice: Number(salePrice),
      listPrice: Number(listPrice),
      currentSellingPrice: Number(currentSellingPrice),
      promoPrice: promoPrice ? Number(promoPrice) : null,
      promoStartAt: promoStartAt ? new Date(promoStartAt).toISOString() : null,
      promoEndAt: promoEndAt ? new Date(promoEndAt).toISOString() : null,
      costPrice: Number(costPrice),
      minOrderQty: Number(minOrderQty),
      orderQtyStep: Number(orderQtyStep),
      lowStockThreshold: lowStockThreshold ? Number(lowStockThreshold) : null,
      reorderPoint: reorderPoint ? Number(reorderPoint) : null,
      isPublic,
      isFeatured,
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
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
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
              <Label htmlFor="product-barcode">Barcode</Label>
              <Input
                id="product-barcode"
                value={barcode}
                onChange={(event) => setBarcode(event.target.value)}
                placeholder="Retail barcode"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-brand">Brand</Label>
              <Input
                id="product-brand"
                value={brand}
                onChange={(event) => setBrand(event.target.value)}
                placeholder="Brand or manufacturer"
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
            <Label htmlFor="product-image-url">Image URL</Label>
            <Input
              id="product-image-url"
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
              placeholder="https://cdn.example.com/product.jpg"
            />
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

          <div className="space-y-2">
            <Label htmlFor="product-short-description">Short description</Label>
            <Input
              id="product-short-description"
              value={shortDescription}
              onChange={(event) => setShortDescription(event.target.value)}
              placeholder="One-line merchandising summary"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-description">Description</Label>
            <Textarea
              id="product-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Detailed product, packaging, or usage notes"
            />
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
              <Label htmlFor="product-list-price">List price</Label>
              <Input
                id="product-list-price"
                type="number"
                min={0}
                value={listPrice}
                onChange={(event) => setListPrice(event.target.value)}
              />
              {fieldErrors.listPrice ? (
                <p className="text-xs text-destructive">{fieldErrors.listPrice}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-current-selling-price">Current selling price</Label>
              <Input
                id="product-current-selling-price"
                type="number"
                min={0}
                value={currentSellingPrice}
                onChange={(event) => {
                  setCurrentSellingPrice(event.target.value);
                  setSalePrice(event.target.value);
                }}
              />
              {fieldErrors.currentSellingPrice ? (
                <p className="text-xs text-destructive">{fieldErrors.currentSellingPrice}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-sale-price">Legacy sale price</Label>
              <Input
                id="product-sale-price"
                type="number"
                min={0}
                value={salePrice}
                onChange={(event) => {
                  setSalePrice(event.target.value);
                  setCurrentSellingPrice(event.target.value);
                }}
              />
              {fieldErrors.salePrice ? (
                <p className="text-xs text-destructive">{fieldErrors.salePrice}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="product-promo-price">Promo price</Label>
              <Input
                id="product-promo-price"
                type="number"
                min={0}
                value={promoPrice}
                onChange={(event) => setPromoPrice(event.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-promo-start">Promo start</Label>
              <Input
                id="product-promo-start"
                type="datetime-local"
                value={promoStartAt}
                onChange={(event) => setPromoStartAt(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-promo-end">Promo end</Label>
              <Input
                id="product-promo-end"
                type="datetime-local"
                value={promoEndAt}
                onChange={(event) => setPromoEndAt(event.target.value)}
              />
            </div>
          </div>
          {fieldErrors.promoStartAt ? (
            <p className="-mt-2 text-xs text-destructive">{fieldErrors.promoStartAt}</p>
          ) : null}

          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="product-min-order-qty">Min order qty</Label>
              <Input
                id="product-min-order-qty"
                type="number"
                min={1}
                value={minOrderQty}
                onChange={(event) => setMinOrderQty(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-order-qty-step">Order step</Label>
              <Input
                id="product-order-qty-step"
                type="number"
                min={1}
                value={orderQtyStep}
                onChange={(event) => setOrderQtyStep(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-low-stock-threshold">Low stock</Label>
              <Input
                id="product-low-stock-threshold"
                type="number"
                min={0}
                value={lowStockThreshold}
                onChange={(event) => setLowStockThreshold(event.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-reorder-point">Reorder point</Label>
              <Input
                id="product-reorder-point"
                type="number"
                min={0}
                value={reorderPoint}
                onChange={(event) => setReorderPoint(event.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl border border-border/70 p-3">
              <Checkbox
                id="product-is-public"
                checked={isPublic}
                onCheckedChange={(checked) => setIsPublic(Boolean(checked))}
              />
              <div>
                <Label htmlFor="product-is-public">Public catalog</Label>
                <p className="text-xs text-muted-foreground">
                  Show this product in public ordering flows.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-border/70 p-3">
              <Checkbox
                id="product-is-featured"
                checked={isFeatured}
                onCheckedChange={(checked) => setIsFeatured(Boolean(checked))}
              />
              <div>
                <Label htmlFor="product-is-featured">Featured product</Label>
                <p className="text-xs text-muted-foreground">
                  Highlight this item in curated catalog views later.
                </p>
              </div>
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
              Number.isNaN(Number(costPrice)) ||
              Number.isNaN(Number(listPrice)) ||
              Number.isNaN(Number(currentSellingPrice))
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
