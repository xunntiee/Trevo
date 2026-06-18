import { useEffect, useRef, useState } from "react";
import { ImagePlus, LoaderCircle, Upload } from "lucide-react";
import {
  getApiErrorMessage,
  type Category,
  type Product,
  type Supplier,
  uploadImage,
} from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SafeDialogContent } from "@/components/safe-dialog-content";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import { Input } from "@/components/ui/input";
import { IntegerInput } from "@/components/integer-input";
import { CurrencyInput } from "@/components/currency-input";
import { Label } from "@/components/ui/label";
import { SmartImage } from "@/components/smart-image";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useApiContext } from "@/hooks/use-api-context";
import { showError, showSuccess } from "@/lib/toast-helpers";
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
  suppliers: Supplier[];
  product: Product | null;
  isPending?: boolean;
  onSubmit: (values: ProductFormValues) => Promise<void>;
};

export function ProductFormDialog({
  open,
  onOpenChange,
  categories,
  suppliers,
  product,
  isPending = false,
  onSubmit,
}: ProductFormDialogProps) {
  const { context } = useApiContext();
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [brand, setBrand] = useState("");
  const [supplierRef, setSupplierRef] = useState("none");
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
  const [initialSnapshot, setInitialSnapshot] = useState<string>("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setName(product?.name ?? "");
    setSku(product?.sku ?? "");
    setBarcode(product?.barcode ?? "");
    setBrand(product?.brand ?? "");
    setSupplierRef(product?.supplierRef ?? "none");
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

    setInitialSnapshot(
      JSON.stringify({
        name: product?.name ?? "",
        sku: product?.sku ?? "",
        barcode: product?.barcode ?? "",
        brand: product?.brand ?? "",
        supplierRef: product?.supplierRef ?? "none",
        unit: product?.unit ?? "piece",
        categoryId: product?.categoryId ?? "none",
        imageUrl: product?.imageUrl ?? "",
        shortDescription: product?.shortDescription ?? "",
        description: product?.description ?? "",
        salePrice: `${product?.salePrice ?? 0}`,
        listPrice: `${product?.listPrice ?? product?.salePrice ?? 0}`,
        currentSellingPrice: `${product?.currentSellingPrice ?? product?.salePrice ?? 0}`,
        promoPrice: product?.promoPrice != null ? `${product.promoPrice}` : "",
        promoStartAt: toDateTimeLocalValue(product?.promoStartAt),
        promoEndAt: toDateTimeLocalValue(product?.promoEndAt),
        costPrice: `${product?.costPrice ?? 0}`,
        minOrderQty: `${product?.minOrderQty ?? 1}`,
        orderQtyStep: `${product?.orderQtyStep ?? 1}`,
        lowStockThreshold:
          product?.lowStockThreshold != null ? `${product.lowStockThreshold}` : "",
        reorderPoint: product?.reorderPoint != null ? `${product.reorderPoint}` : "",
        isPublic: product?.isPublic ?? true,
        isFeatured: product?.isFeatured ?? false,
      }),
    );
  }, [open, product]);

  const currentSnapshot = JSON.stringify({
    name,
    sku,
    barcode,
    brand,
    supplierRef,
    unit,
    categoryId,
    imageUrl,
    shortDescription,
    description,
    salePrice,
    listPrice,
    currentSellingPrice,
    promoPrice,
    promoStartAt,
    promoEndAt,
    costPrice,
    minOrderQty,
    orderQtyStep,
    lowStockThreshold,
    reorderPoint,
    isPublic,
    isFeatured,
  });
  const isDirty = open && initialSnapshot !== "" && currentSnapshot !== initialSnapshot;
  useUnsavedChangesWarning(isDirty);

  async function handleSubmit() {
    const parsed = productFormSchema.safeParse({
      name,
      sku,
      barcode,
      brand,
      supplierRef: supplierRef === "none" ? null : supplierRef,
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

  async function handleImageUpload(file: File) {
    if (!context) {
      showError("Thiếu ngữ cảnh workspace để upload ảnh.");
      return;
    }

    setIsUploadingImage(true);
    try {
      const uploaded = await uploadImage(context, file);
      setImageUrl(uploaded.url);
      showSuccess("Đã upload ảnh và gắn URL tự động");
    } catch (error) {
      showError(getApiErrorMessage(error));
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SafeDialogContent
        isDirty={isDirty}
        className="max-h-[92vh] overflow-y-auto sm:max-w-4xl"
      >
        <DialogHeader>
          <DialogTitle>{product ? "Sửa sản phẩm" : "Tạo sản phẩm"}</DialogTitle>
          <DialogDescription>
            Giữ thông tin sản phẩm chính xác để đơn hàng, tồn kho và báo cáo luôn đáng tin cậy.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="product-name">Tên sản phẩm</Label>
            <Input
              id="product-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ví dụ: Trà sữa matcha 350ml"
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
                placeholder="Mã nội bộ (không bắt buộc)"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-barcode">Mã vạch</Label>
              <Input
                id="product-barcode"
                value={barcode}
                onChange={(event) => setBarcode(event.target.value)}
                placeholder="Mã vạch bán lẻ"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-brand">Thương hiệu</Label>
              <Input
                id="product-brand"
                value={brand}
                onChange={(event) => setBrand(event.target.value)}
                placeholder="Thương hiệu hoặc nhà sản xuất"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-unit">Đơn vị</Label>
              <Input
                id="product-unit"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
                placeholder="cái, hộp, chai..."
              />
              {fieldErrors.unit ? (
                <p className="text-xs text-destructive">{fieldErrors.unit}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-supplier">Nhà cung cấp</Label>
            <Select value={supplierRef} onValueChange={setSupplierRef}>
              <SelectTrigger id="product-supplier">
                <SelectValue placeholder="Chọn nhà cung cấp" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Không gán nhà cung cấp</SelectItem>
                {suppliers.map((supplier) => (
                  <SelectItem key={supplier.id} value={supplier.id}>
                    {supplier.code ? `${supplier.code} • ${supplier.name}` : supplier.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-image-url">URL hình ảnh</Label>
            <div className="flex flex-col gap-3">
              <div className="flex gap-2">
                <Input
                  id="product-image-url"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  placeholder="https://cdn.example.com/product.jpg"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      void handleImageUpload(file);
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={isUploadingImage || !context}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isUploadingImage ? (
                    <LoaderCircle className="mr-2 size-4 animate-spin" />
                  ) : (
                    <Upload className="mr-2 size-4" />
                  )}
                  Upload
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                URL dạng <code>http://127.0.0.1:3200/...</code> chỉ hoạt động khi Trevo và
                server ảnh cùng chạy trên chính máy bạn. Với production, nên dùng URL HTTPS
                công khai hoặc bấm <code>Upload</code> để lưu ảnh vào Trevo.
              </p>
              <div className="overflow-hidden rounded-xl border border-border/70 bg-muted/20">
                {imageUrl ? (
                  <SmartImage
                    src={imageUrl}
                    alt={name || "Preview ảnh sản phẩm"}
                    containerClassName="h-52 w-full bg-muted/20"
                    imgClassName="object-contain"
                    fallback={
                      <div className="flex flex-col items-center gap-2 text-center text-xs text-muted-foreground">
                        <ImagePlus className="size-5" />
                        <span>Không tải được ảnh từ URL này</span>
                      </div>
                    }
                  />
                ) : (
                  <div className="flex h-52 w-full items-center justify-center text-xs text-muted-foreground">
                    Chưa có ảnh xem trước
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-category">Danh mục</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger id="product-category">
                <SelectValue placeholder="Chọn danh mục" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Không có danh mục</SelectItem>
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
            <Label htmlFor="product-short-description">Mô tả ngắn</Label>
            <Input
              id="product-short-description"
              value={shortDescription}
              onChange={(event) => setShortDescription(event.target.value)}
              placeholder="Tóm tắt sản phẩm trong một dòng"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-description">Mô tả chi tiết</Label>
            <Textarea
              id="product-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Thông tin chi tiết về sản phẩm, đóng gói hoặc cách sử dụng"
            />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-cost-price">Giá vốn</Label>
              <CurrencyInput
                id="product-cost-price"
                min={0}
                value={costPrice === "" ? "" : Number(costPrice)}
                onChange={(v) => setCostPrice(v === undefined ? "" : String(v))}
              />
              {fieldErrors.costPrice ? (
                <p className="text-xs text-destructive">{fieldErrors.costPrice}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-list-price">Giá niêm yết</Label>
              <CurrencyInput
                id="product-list-price"
                min={0}
                value={listPrice === "" ? "" : Number(listPrice)}
                onChange={(v) => setListPrice(v === undefined ? "" : String(v))}
              />
              {fieldErrors.listPrice ? (
                <p className="text-xs text-destructive">{fieldErrors.listPrice}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-current-selling-price">Giá bán hiện tại</Label>
              <CurrencyInput
                id="product-current-selling-price"
                min={0}
                value={currentSellingPrice === "" ? "" : Number(currentSellingPrice)}
                onChange={(v) => {
                  const next = v === undefined ? "" : String(v);
                  setCurrentSellingPrice(next);
                  setSalePrice(next);
                }}
              />
              {fieldErrors.currentSellingPrice ? (
                <p className="text-xs text-destructive">{fieldErrors.currentSellingPrice}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-sale-price">Giá bán cũ</Label>
              <CurrencyInput
                id="product-sale-price"
                min={0}
                value={salePrice === "" ? "" : Number(salePrice)}
                onChange={(v) => {
                  const next = v === undefined ? "" : String(v);
                  setSalePrice(next);
                  setCurrentSellingPrice(next);
                }}
              />
              {fieldErrors.salePrice ? (
                <p className="text-xs text-destructive">{fieldErrors.salePrice}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="product-promo-price">Giá khuyến mãi</Label>
              <CurrencyInput
                id="product-promo-price"
                min={0}
                value={promoPrice === "" ? "" : Number(promoPrice)}
                onChange={(v) => setPromoPrice(v === undefined ? "" : String(v))}
                placeholder="Không bắt buộc"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-promo-start">Bắt đầu KM</Label>
              <Input
                id="product-promo-start"
                type="datetime-local"
                value={promoStartAt}
                onChange={(event) => setPromoStartAt(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-promo-end">Kết thúc KM</Label>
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
              <Label htmlFor="product-min-order-qty">SL tối thiểu</Label>
              <IntegerInput
                id="product-min-order-qty"
                min={1}
                value={minOrderQty === "" ? "" : Number(minOrderQty)}
                onChange={(v) => setMinOrderQty(v === undefined ? "" : String(v))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-order-qty-step">Bước đặt hàng</Label>
              <IntegerInput
                id="product-order-qty-step"
                min={1}
                value={orderQtyStep === "" ? "" : Number(orderQtyStep)}
                onChange={(v) => setOrderQtyStep(v === undefined ? "" : String(v))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-low-stock-threshold">Ngưỡng tồn thấp</Label>
              <IntegerInput
                id="product-low-stock-threshold"
                min={0}
                value={lowStockThreshold === "" ? "" : Number(lowStockThreshold)}
                onChange={(v) => setLowStockThreshold(v === undefined ? "" : String(v))}
                placeholder="Không bắt buộc"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-reorder-point">Điểm đặt lại hàng</Label>
              <IntegerInput
                id="product-reorder-point"
                min={0}
                value={reorderPoint === "" ? "" : Number(reorderPoint)}
                onChange={(v) => setReorderPoint(v === undefined ? "" : String(v))}
                placeholder="Không bắt buộc"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex items-center gap-3 p-3 border rounded-xl border-border/70">
              <Checkbox
                id="product-is-public"
                checked={isPublic}
                onCheckedChange={(checked) => setIsPublic(Boolean(checked))}
              />
              <div>
                <Label htmlFor="product-is-public">Hiển thị công khai</Label>
                <p className="text-xs text-muted-foreground">
                  Hiển thị sản phẩm này trong trang đặt hàng công khai.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 border rounded-xl border-border/70">
              <Checkbox
                id="product-is-featured"
                checked={isFeatured}
                onCheckedChange={(checked) => setIsFeatured(Boolean(checked))}
              />
              <div>
                <Label htmlFor="product-is-featured">Sản phẩm nổi bật</Label>
                <p className="text-xs text-muted-foreground">
                  Đánh dấu nổi bật trong các danh mục được tuyển chọn.
                </p>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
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
                Đang lưu...
              </>
            ) : product ? (
              "Lưu sản phẩm"
            ) : (
              "Tạo sản phẩm"
            )}
          </Button>
        </DialogFooter>
      </SafeDialogContent>
    </Dialog>
  );
}
