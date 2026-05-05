import { type FormEvent, useDeferredValue, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Folder, FolderOpen, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useApiContext } from "@/hooks/use-api-context";
import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  getApiErrorMessage,
  getStockQuantities,
  listCategories,
  listProductsWithFilters,
  type Category,
  type Product,
  updateCategory,
  updateProduct,
} from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type CategoryNode = Category & { children: CategoryNode[] };

function buildCategoryTree(categories: Category[]) {
  const nodeMap = new Map<string, CategoryNode>();
  const roots: CategoryNode[] = [];

  for (const category of categories) {
    nodeMap.set(category.id, { ...category, children: [] });
  }

  for (const category of categories) {
    const node = nodeMap.get(category.id);
    if (!node) {
      continue;
    }

    if (category.parentCategoryId && nodeMap.has(category.parentCategoryId)) {
      nodeMap.get(category.parentCategoryId)?.children.push(node);
      continue;
    }

    roots.push(node);
  }

  return roots;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

function stockStatus(quantity: number) {
  if (quantity <= 0) {
    return {
      text: "Hết hàng",
      className: "border-red-500/40 text-red-600 bg-red-500/5",
    };
  }

  if (quantity <= 5) {
    return {
      text: "Tồn thấp",
      className: "border-amber-500/40 text-amber-600 bg-amber-500/5",
    };
  }

  return {
    text: "Còn hàng",
    className: "border-emerald-500/40 text-emerald-600 bg-emerald-500/5",
  };
}

function toNumber(value: string) {
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    return 0;
  }
  return parsed;
}

export default function ProductsPage() {
  const { context, isPending } = useApiContext();
  const queryClient = useQueryClient();

  const [searchKeyword, setSearchKeyword] = useState("");
  const deferredSearch = useDeferredValue(searchKeyword);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>();
  const [activeOnly, setActiveOnly] = useState(true);

  const [isProductDialogOpen, setIsProductDialogOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productName, setProductName] = useState("");
  const [productSku, setProductSku] = useState("");
  const [productUnit, setProductUnit] = useState("cai");
  const [productSalePrice, setProductSalePrice] = useState("0");
  const [productCostPrice, setProductCostPrice] = useState("0");
  const [productCategoryId, setProductCategoryId] = useState("");

  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [parentCategoryId, setParentCategoryId] = useState("");

  const [deletingProduct, setDeletingProduct] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleteProductInput, setDeleteProductInput] = useState("");

  const [deletingCategory, setDeletingCategory] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleteCategoryInput, setDeleteCategoryInput] = useState("");

  const categoriesQuery = useQuery({
    queryKey: ["categories", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listCategories(context);
    },
    enabled: Boolean(context),
  });

  const productsQuery = useQuery({
    queryKey: [
      "products",
      context?.organizationId,
      deferredSearch,
      selectedCategoryId ?? "all",
      activeOnly,
    ],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listProductsWithFilters(context, {
        search: deferredSearch || undefined,
        categoryId: selectedCategoryId,
        includeInactive: !activeOnly,
      });
    },
    enabled: Boolean(context),
  });

  const stockQuantitiesQuery = useQuery({
    queryKey: [
      "stock-quantities",
      context?.organizationId,
      (productsQuery.data ?? []).map((product) => product.id).join(","),
    ],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return getStockQuantities(
        context,
        (productsQuery.data ?? []).map((product) => product.id),
      );
    },
    enabled: Boolean(context) && (productsQuery.data?.length ?? 0) > 0,
  });

  const createProductMutation = useMutation({
    mutationFn: async (payload: {
      name: string;
      sku?: string;
      unit?: string;
      categoryId?: string;
      salePrice: number;
      costPrice: number;
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return createProduct(context, payload);
    },
    onSuccess: async () => {
      toast.success("Đã tạo sản phẩm");
      setIsProductDialogOpen(false);
      await queryClient.invalidateQueries({
        queryKey: ["products", context?.organizationId],
      });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const updateProductMutation = useMutation({
    mutationFn: async (payload: {
      productId: string;
      name: string;
      sku?: string;
      unit?: string;
      categoryId?: string | null;
      salePrice: number;
      costPrice: number;
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return updateProduct(context, payload.productId, {
        name: payload.name,
        sku: payload.sku || null,
        unit: payload.unit || null,
        categoryId: payload.categoryId || null,
        salePrice: payload.salePrice,
        costPrice: payload.costPrice,
      });
    },
    onSuccess: async () => {
      toast.success("Đã cập nhật sản phẩm");
      setIsProductDialogOpen(false);
      await queryClient.invalidateQueries({
        queryKey: ["products", context?.organizationId],
      });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (productId: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return deleteProduct(context, productId);
    },
    onSuccess: async () => {
      toast.success("Đã xóa sản phẩm");
      setDeletingProduct(null);
      setDeleteProductInput("");
      await queryClient.invalidateQueries({
        queryKey: ["products", context?.organizationId],
      });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (payload: {
      name: string;
      description?: string;
      parentCategoryId?: string;
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return createCategory(context, payload);
    },
    onSuccess: async (createdCategory) => {
      toast.success("Đã tạo danh mục");
      setIsCategoryDialogOpen(false);
      setSelectedCategoryId(createdCategory.id);
      setProductCategoryId(createdCategory.id);
      await queryClient.invalidateQueries({
        queryKey: ["categories", context?.organizationId],
      });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async (payload: {
      categoryId: string;
      name: string;
      description: string | null;
      parentCategoryId: string | null;
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return updateCategory(context, payload.categoryId, {
        name: payload.name,
        description: payload.description,
        parentCategoryId: payload.parentCategoryId,
      });
    },
    onSuccess: async () => {
      toast.success("Đã cập nhật danh mục");
      setIsCategoryDialogOpen(false);
      await queryClient.invalidateQueries({
        queryKey: ["categories", context?.organizationId],
      });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (categoryId: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return deleteCategory(context, categoryId);
    },
    onSuccess: async () => {
      toast.success("Đã xóa danh mục");
      setDeletingCategory(null);
      setDeleteCategoryInput("");
      await queryClient.invalidateQueries({
        queryKey: ["categories", context?.organizationId],
      });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const category of categoriesQuery.data ?? []) {
      map.set(category.id, category.name);
    }
    return map;
  }, [categoriesQuery.data]);

  const categoryTree = useMemo(
    () => buildCategoryTree(categoriesQuery.data ?? []),
    [categoriesQuery.data],
  );

  const openCreateProductDialog = () => {
    setEditingProductId(null);
    setProductName("");
    setProductSku("");
    setProductUnit("cai");
    setProductSalePrice("0");
    setProductCostPrice("0");
    setProductCategoryId(selectedCategoryId ?? "");
    setIsProductDialogOpen(true);
  };

  const openEditProductDialog = (product: Product) => {
    setEditingProductId(product.id);
    setProductName(product.name);
    setProductSku(product.sku ?? "");
    setProductUnit(product.unit ?? "cai");
    setProductSalePrice(`${product.salePrice}`);
    setProductCostPrice(`${product.costPrice}`);
    setProductCategoryId(product.categoryId ?? "");
    setIsProductDialogOpen(true);
  };

  const openCreateCategoryDialog = () => {
    setEditingCategoryId(null);
    setCategoryName("");
    setCategoryDescription("");
    setParentCategoryId(selectedCategoryId ?? "");
    setIsCategoryDialogOpen(true);
  };

  const openEditCategoryDialog = (categoryId: string) => {
    const category = (categoriesQuery.data ?? []).find((item) => item.id === categoryId);
    if (!category) {
      return;
    }

    setEditingCategoryId(category.id);
    setCategoryName(category.name);
    setCategoryDescription(category.description ?? "");
    setParentCategoryId(category.parentCategoryId ?? "");
    setIsCategoryDialogOpen(true);
  };

  const askDeleteCategory = (categoryId: string) => {
    const category = (categoriesQuery.data ?? []).find((item) => item.id === categoryId);
    if (!category) {
      return;
    }
    setDeletingCategory({ id: category.id, name: category.name });
    setDeleteCategoryInput("");
  };

  const askDeleteProduct = (product: Product) => {
    setDeletingProduct({ id: product.id, name: product.name });
    setDeleteProductInput("");
  };

  const handleSubmitProduct = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (productName.trim().length < 2) {
      toast.error("Tên sản phẩm cần ít nhất 2 ký tự");
      return;
    }

    const salePrice = toNumber(productSalePrice);
    const costPrice = toNumber(productCostPrice);

    if (salePrice < 0 || costPrice < 0) {
      toast.error("Giá phải lớn hơn hoặc bằng 0");
      return;
    }

    if (editingProductId) {
      updateProductMutation.mutate({
        productId: editingProductId,
        name: productName.trim(),
        sku: productSku.trim() || undefined,
        unit: productUnit.trim() || undefined,
        categoryId: productCategoryId || null,
        salePrice,
        costPrice,
      });
      return;
    }

    createProductMutation.mutate({
      name: productName.trim(),
      sku: productSku.trim() || undefined,
      unit: productUnit.trim() || undefined,
      categoryId: productCategoryId || undefined,
      salePrice,
      costPrice,
    });
  };

  const handleSubmitCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (categoryName.trim().length < 2) {
      toast.error("Tên danh mục cần ít nhất 2 ký tự");
      return;
    }

    if (editingCategoryId && parentCategoryId === editingCategoryId) {
      toast.error("Danh mục khong the chon chinh no lam danh muc cha");
      return;
    }

    if (editingCategoryId) {
      updateCategoryMutation.mutate({
        categoryId: editingCategoryId,
        name: categoryName.trim(),
        description: categoryDescription.trim() || null,
        parentCategoryId: parentCategoryId || null,
      });
      return;
    }

    createCategoryMutation.mutate({
      name: categoryName.trim(),
      description: categoryDescription.trim() || undefined,
      parentCategoryId: parentCategoryId || undefined,
    });
  };

  const confirmDeleteProduct = () => {
    if (!deletingProduct) {
      return;
    }

    if (deleteProductInput.trim() !== deletingProduct.name) {
      toast.error("Nhập đúng tên sản phẩm để xác nhận xóa");
      return;
    }

    deleteProductMutation.mutate(deletingProduct.id);
  };

  const confirmDeleteCategory = () => {
    if (!deletingCategory) {
      return;
    }

    if (deleteCategoryInput.trim() !== deletingCategory.name) {
      toast.error("Nhập đúng tên danh mục để xác nhận xóa");
      return;
    }

    deleteCategoryMutation.mutate(deletingCategory.id);
  };

  if (isPending) {
    return <p className="text-sm text-muted-foreground">Đang tải workspace context...</p>;
  }

  if (!context) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-destructive">
          Không tìm thấy thông tin tổ chức. Hãy chọn tổ chức trước.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-4">
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card className="h-fit">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Danh mục</CardTitle>
              <Button size="sm" variant="ghost" onClick={openCreateCategoryDialog}>
                <Plus />
                Thêm
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <button
              type="button"
              onClick={() => setSelectedCategoryId(undefined)}
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent",
                !selectedCategoryId && "bg-accent font-medium",
              )}
            >
              <Folder className="size-4" />
              Tất cả
            </button>

            {categoryTree.map((node) => (
              <CategoryTreeItem
                key={node.id}
                node={node}
                selectedCategoryId={selectedCategoryId}
                onSelectCategory={setSelectedCategoryId}
                onEditCategory={openEditCategoryDialog}
                onDeleteCategory={askDeleteCategory}
              />
            ))}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[240px] flex-1">
                  <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    value={searchKeyword}
                    onChange={(event) => setSearchKeyword(event.target.value)}
                    placeholder="Tìm theo tên sản phẩm..."
                    className="pl-8"
                  />
                </div>

                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={activeOnly}
                    onCheckedChange={(checked) => setActiveOnly(checked === true)}
                  />
                  Chỉ đang bán
                </label>

                <Button onClick={openCreateProductDialog}>
                  <Plus />
                  Thêm sản phẩm
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Danh sách sản phẩm</CardTitle>
            </CardHeader>
            <CardContent>
              {productsQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Đang tải sản phẩm...</p>
              ) : productsQuery.isError ? (
                <p className="text-sm text-destructive">
                  {getApiErrorMessage(productsQuery.error)}
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sản phẩm</TableHead>
                      <TableHead>Danh mục</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead className="text-right">Giá vốn</TableHead>
                      <TableHead className="text-right">Giá bán</TableHead>
                      <TableHead className="text-right">Tồn kho</TableHead>
                      <TableHead className="text-right">Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(productsQuery.data ?? []).length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                          Không có sản phẩm phù hợp bộ lọc hiện tại.
                        </TableCell>
                      </TableRow>
                    ) : (
                      (productsQuery.data ?? []).map((product) => {
                        const quantity = stockQuantitiesQuery.data?.quantities[product.id] ?? 0;
                        const status = stockStatus(quantity);
                        return (
                          <TableRow key={product.id}>
                            <TableCell className="font-medium">{product.name}</TableCell>
                            <TableCell>
                              <div
                                className="max-w-[120px] truncate"
                                title={product.categoryId ? (categoryNameById.get(product.categoryId) ?? "N/A") : ""}
                              >
                                {product.categoryId
                                  ? (categoryNameById.get(product.categoryId) ?? "N/A")
                                  : "-"}
                              </div>
                            </TableCell>
                            <TableCell>{product.sku ?? "-"}</TableCell>
                            <TableCell className="text-right">
                              {formatCurrency(product.costPrice)}
                            </TableCell>
                            <TableCell className="text-right">
                              {formatCurrency(product.salePrice)}
                            </TableCell>
                            <TableCell className="text-right">{quantity}</TableCell>
                            <TableCell className="text-right">
                              <Badge variant="outline" className={status.className}>
                                {status.text}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => openEditProductDialog(product)}
                                  title="Sửa sản phẩm"
                                >
                                  <Edit3 className="size-4" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => askDeleteProduct(product)}
                                  title="Xóa sản phẩm"
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={isProductDialogOpen} onOpenChange={setIsProductDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingProductId ? "Sửa sản phẩm" : "Thêm sản phẩm"}</DialogTitle>
            <DialogDescription>
              {editingProductId
                ? "Cập nhật thông tin sản phẩm."
                : "Tạo sản phẩm mới để dùng cho đơn hàng và kho."}
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handleSubmitProduct}>
            <div className="space-y-2">
              <Label htmlFor="product-name">Tên sản phẩm</Label>
              <Input
                id="product-name"
                value={productName}
                onChange={(event) => setProductName(event.target.value)}
                placeholder="Vi du: Coca Cola 330ml"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="product-sku">SKU</Label>
                <Input
                  id="product-sku"
                  value={productSku}
                  onChange={(event) => setProductSku(event.target.value)}
                  placeholder="Tùy chọn"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-unit">Đơn vị</Label>
                <Input
                  id="product-unit"
                  value={productUnit}
                  onChange={(event) => setProductUnit(event.target.value)}
                  placeholder="cai, hop..."
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-category">Danh mục</Label>
              <select
                id="product-category"
                value={productCategoryId}
                onChange={(event) => setProductCategoryId(event.target.value)}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm outline-none"
              >
                <option value="">Không chọn danh mục</option>
                {(categoriesQuery.data ?? []).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="product-cost-price">Giá vốn</Label>
                <Input
                  id="product-cost-price"
                  type="number"
                  min={0}
                  value={productCostPrice}
                  onChange={(event) => setProductCostPrice(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-sale-price">Giá bán</Label>
                <Input
                  id="product-sale-price"
                  type="number"
                  min={0}
                  value={productSalePrice}
                  onChange={(event) => setProductSalePrice(event.target.value)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="submit"
                disabled={createProductMutation.isPending || updateProductMutation.isPending}
              >
                {createProductMutation.isPending || updateProductMutation.isPending
                  ? "Đang lưu..."
                  : "Lưu sản phẩm"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCategoryId ? "Sửa danh mục" : "Thêm danh mục"}</DialogTitle>
            <DialogDescription>Quản lý cấu trúc danh mục để tổ chức sản phẩm.</DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handleSubmitCategory}>
            <div className="space-y-2">
              <Label htmlFor="category-name">Tên danh mục</Label>
              <Input
                id="category-name"
                value={categoryName}
                onChange={(event) => setCategoryName(event.target.value)}
                placeholder="Vi du: Nuoc giai khat"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category-parent">Danh mục cha</Label>
              <select
                id="category-parent"
                value={parentCategoryId}
                onChange={(event) => setParentCategoryId(event.target.value)}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm outline-none"
              >
                <option value="">Không có (danh mục gốc)</option>
                {(categoriesQuery.data ?? [])
                  .filter((category) => category.id !== editingCategoryId)
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="category-description">Mô tả</Label>
              <Input
                id="category-description"
                value={categoryDescription}
                onChange={(event) => setCategoryDescription(event.target.value)}
                placeholder="Mô tả ngan cho danh muc"
              />
            </div>

            <DialogFooter>
              <Button
                type="submit"
                disabled={createCategoryMutation.isPending || updateCategoryMutation.isPending}
              >
                {createCategoryMutation.isPending || updateCategoryMutation.isPending
                  ? "Đang lưu..."
                  : "Lưu danh mục"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(deletingProduct)} onOpenChange={(open) => !open && setDeletingProduct(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận xóa sản phẩm</DialogTitle>
            <DialogDescription>
              Xác nhận bạn muốn xóa sản phẩm này.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Sản phẩm cần xóa: <span className="font-medium text-foreground">{deletingProduct?.name}</span>
            </p>
            <p className="text-sm font-medium text-destructive">
              Hành động này không thể hoàn tác!
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingProduct(null)}>
              Hủy
            </Button>
            <Button
              variant="destructive"
              className="text-white bg-red-600 hover:bg-red-700"
              onClick={confirmDeleteProduct}
              disabled={deleteProductMutation.isPending}
            >
              {deleteProductMutation.isPending ? "Đang xóa..." : "Xóa sản phẩm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deletingCategory)} onOpenChange={(open) => !open && setDeletingCategory(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận xóa danh mục</DialogTitle>
            <DialogDescription>
              Xác nhận bạn muốn xóa danh mục này.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Danh mục cần xóa: <span className="font-medium text-foreground">{deletingCategory?.name}</span>
            </p>
            <p className="text-sm font-medium text-destructive">
              Hành động này không thể hoàn tác!
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCategory(null)}>
              Hủy
            </Button>
            <Button
              variant="destructive"
              className="text-white bg-red-600 hover:bg-red-700"
              onClick={confirmDeleteCategory}
              disabled={deleteCategoryMutation.isPending}
            >
              {deleteCategoryMutation.isPending ? "Đang xóa..." : "Xóa danh mục"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CategoryTreeItem({
  node,
  selectedCategoryId,
  onSelectCategory,
  onEditCategory,
  onDeleteCategory,
  level = 0,
}: {
  node: CategoryNode;
  selectedCategoryId?: string;
  onSelectCategory: (categoryId?: string) => void;
  onEditCategory: (categoryId: string) => void;
  onDeleteCategory: (categoryId: string) => void;
  level?: number;
}) {
  const isSelected = selectedCategoryId === node.id;
  const hasChildren = node.children.length > 0;
  const Icon = hasChildren ? FolderOpen : Folder;

  return (
    <div>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-md px-2.5 py-2 text-sm hover:bg-accent",
          isSelected && "bg-accent font-medium",
        )}
        style={{ paddingLeft: `${10 + level * 12}px` }}
      >
        <button
          type="button"
          onClick={() => onSelectCategory(node.id)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          title={node.name}
        >
          <Icon className="size-4 shrink-0" />
          <span className="max-w-[118px] truncate">{node.name}</span>
        </button>
        <div className="flex items-center opacity-0 transition-opacity group-hover:opacity-100">
          <button
            type="button"
            onClick={() => onEditCategory(node.id)}
            aria-label={`Edit ${node.name}`}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Edit3 className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteCategory(node.id)}
            aria-label={`Delete ${node.name}`}
            className="rounded p-1 text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>

      {node.children.map((child) => (
        <CategoryTreeItem
          key={child.id}
          node={child}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={onSelectCategory}
          onEditCategory={onEditCategory}
          onDeleteCategory={onDeleteCategory}
          level={level + 1}
        />
      ))}
    </div>
  );
}
