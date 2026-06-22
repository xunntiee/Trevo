import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { showError, showSuccess } from "@/lib/toast-helpers";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createCategory,
  createProduct,
  createSupplier,
  deleteCategory,
  deleteProduct,
  deleteSupplier,
  getApiErrorMessage,
  listCategories,
  listProductsPaginated,
  listSuppliers,
  type Category,
  type Product,
  type Supplier,
  updateSupplier,
  updateCategory,
  updateProduct,
} from "@/lib/api-client";
import { buildCategoryTree } from "../utils";

type ProductFormValues = {
  name: string;
  sku?: string;
  barcode?: string;
  brand?: string;
  supplierRef?: string | null;
  unit?: string;
  categoryId?: string | null;
  imageUrl?: string;
  shortDescription?: string;
  description?: string;
  salePrice: number;
  listPrice: number;
  currentSellingPrice: number;
  promoPrice?: number | null;
  promoStartAt?: string | null;
  promoEndAt?: string | null;
  costPrice: number;
  minOrderQty: number;
  orderQtyStep: number;
  lowStockThreshold?: number | null;
  reorderPoint?: number | null;
  isPublic: boolean;
  isFeatured: boolean;
};

type CategoryFormValues = {
  name: string;
  description?: string | null;
  parentCategoryId?: string | null;
};

type SupplierFormValues = {
  code?: string | null;
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
};

type ProductListQueryData = {
  data: Product[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

type ProductQuerySnapshot = Array<[readonly unknown[], ProductListQueryData | undefined]>;

function useProductCacheTools(organizationId: string | undefined) {
  const queryClient = useQueryClient();
  const baseKey = ["products", organizationId] as const;

  function snapshotQueries() {
    return queryClient.getQueriesData<ProductListQueryData>({
      queryKey: baseKey,
    }) as ProductQuerySnapshot;
  }

  function restoreQueries(snapshots: ProductQuerySnapshot) {
    for (const [queryKey, data] of snapshots) {
      queryClient.setQueryData(queryKey, data);
    }
  }

  function patchQueries(
    updater: (
      products: ProductListQueryData | undefined,
      queryKey: readonly unknown[]
    ) => ProductListQueryData | undefined
  ) {
    for (const [queryKey, data] of snapshotQueries()) {
      queryClient.setQueryData<ProductListQueryData>(
        queryKey,
        updater(data, queryKey)
      );
    }
  }

  return {
    baseKey,
    patchQueries,
    restoreQueries,
    snapshotQueries,
  };
}

export function useProductLogic() {
  const { context, isPending } = useApiContext();
  const { can } = useWorkspaceAccess();
  const queryClient = useQueryClient();
  const { baseKey, patchQueries, restoreQueries, snapshotQueries } =
    useProductCacheTools(context?.organizationId);
  const canViewSuppliers = can("supplier", "view");

  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>();
  const [activeOnly, setActiveOnly] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [isProductDialogOpen, setIsProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  const deferredSearch = useDeferredValue(searchKeyword);

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, selectedCategoryId, activeOnly]);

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

  const suppliersQuery = useQuery({
    queryKey: ["suppliers", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return listSuppliers(context);
    },
    enabled: Boolean(context && canViewSuppliers),
  });

  const productsQuery = useQuery({
    queryKey: [
      ...baseKey,
      deferredSearch,
      selectedCategoryId ?? "all",
      activeOnly,
      page,
      limit,
    ],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return listProductsPaginated(context, {
        search: deferredSearch || undefined,
        categoryId: selectedCategoryId,
        includeInactive: !activeOnly,
        page,
        limit,
      });
    },
    enabled: Boolean(context),
  });

  const products = productsQuery.data?.data ?? [];
  const pagination = productsQuery.data?.pagination ?? {
    page,
    limit,
    total: 0,
    totalPages: 1,
  };

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const category of categoriesQuery.data ?? []) {
      map.set(category.id, category.name);
    }
    return map;
  }, [categoriesQuery.data]);

  const supplierNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const supplier of suppliersQuery.data ?? []) {
      map.set(supplier.id, supplier.name);
    }
    return map;
  }, [suppliersQuery.data]);

  const categoryTree = useMemo(
    () => buildCategoryTree(categoriesQuery.data ?? []),
    [categoriesQuery.data]
  );

  const createProductMutation = useMutation({
    mutationFn: async (payload: ProductFormValues) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return createProduct(context, {
        ...payload,
        barcode: payload.barcode?.trim() || undefined,
        brand: payload.brand?.trim() || undefined,
        supplierRef: payload.supplierRef || undefined,
        imageUrl: payload.imageUrl?.trim() || undefined,
        shortDescription: payload.shortDescription?.trim() || undefined,
        description: payload.description?.trim() || undefined,
        categoryId: payload.categoryId || undefined,
        promoPrice: payload.promoPrice ?? undefined,
        promoStartAt: payload.promoStartAt || undefined,
        promoEndAt: payload.promoEndAt || undefined,
        lowStockThreshold: payload.lowStockThreshold ?? undefined,
        reorderPoint: payload.reorderPoint ?? undefined,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã tạo sản phẩm");
      setIsProductDialogOpen(false);
      setEditingProduct(null);
      await queryClient.invalidateQueries({ queryKey: baseKey });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const updateProductMutation = useMutation({
    mutationFn: async (payload: ProductFormValues & { productId: string }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return updateProduct(context, payload.productId, {
        name: payload.name,
        sku: payload.sku?.trim() ? payload.sku.trim() : null,
        barcode: payload.barcode?.trim() ? payload.barcode.trim() : null,
        brand: payload.brand?.trim() ? payload.brand.trim() : null,
        supplierRef: payload.supplierRef || null,
        unit: payload.unit?.trim() ? payload.unit.trim() : null,
        categoryId: payload.categoryId || null,
        imageUrl: payload.imageUrl?.trim() ? payload.imageUrl.trim() : null,
        shortDescription: payload.shortDescription?.trim()
          ? payload.shortDescription.trim()
          : null,
        description: payload.description?.trim() ? payload.description.trim() : null,
        salePrice: payload.salePrice,
        listPrice: payload.listPrice,
        currentSellingPrice: payload.currentSellingPrice,
        promoPrice: payload.promoPrice ?? null,
        promoStartAt: payload.promoStartAt || null,
        promoEndAt: payload.promoEndAt || null,
        costPrice: payload.costPrice,
        minOrderQty: payload.minOrderQty,
        orderQtyStep: payload.orderQtyStep,
        lowStockThreshold: payload.lowStockThreshold ?? null,
        reorderPoint: payload.reorderPoint ?? null,
        isPublic: payload.isPublic,
        isFeatured: payload.isFeatured,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã cập nhật sản phẩm");
      setIsProductDialogOpen(false);
      setEditingProduct(null);
      await queryClient.invalidateQueries({ queryKey: baseKey });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (product: Product) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      await deleteProduct(context, product.id);
      return product;
    },
    onMutate: async (product) => {
      await queryClient.cancelQueries({ queryKey: baseKey });
      const snapshots = snapshotQueries();

      patchQueries((products) =>
        products
          ? {
              ...products,
              data: products.data.filter((item) => item.id !== product.id),
            }
          : products
      );

      return { snapshots };
    },
    onError: (error, _product, contextValue) => {
      if (contextValue?.snapshots) {
        restoreQueries(contextValue.snapshots);
      }
      showError(getApiErrorMessage(error));
    },
    onSuccess: async (product) => {
      showSuccess(`Đã xoá ${product.name}`);
      setDeletingProduct(null);
      await queryClient.invalidateQueries({ queryKey: baseKey });
    },
  });

  const toggleProductActiveMutation = useMutation({
    mutationFn: async (product: Product) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return updateProduct(context, product.id, {
        isActive: !product.isActive,
      });
    },
    onMutate: async (product) => {
      await queryClient.cancelQueries({ queryKey: baseKey });
      const snapshots = snapshotQueries();
      const nextActive = !product.isActive;

      patchQueries((response, queryKey) => {
        if (!response) {
          return response;
        }

        const activeOnlyFilter = queryKey[4];
        const nextProducts = response.data
          .map((item) =>
            item.id === product.id ? { ...item, isActive: nextActive } : item
          )
          .filter((item) => {
            if (activeOnlyFilter === true) {
              return item.isActive;
            }
            return true;
          });

        return {
          ...response,
          data: nextProducts,
        };
      });

      return { snapshots, nextActive };
    },
    onError: (error, _product, contextValue) => {
      if (contextValue?.snapshots) {
        restoreQueries(contextValue.snapshots);
      }
      showError(getApiErrorMessage(error));
    },
    onSuccess: async (_updatedProduct, product, contextValue) => {
      showSuccess(
        contextValue?.nextActive
          ? `Đã kích hoạt ${product.name}`
          : `Đã tạm ngưng ${product.name}`
      );
      await queryClient.invalidateQueries({ queryKey: baseKey });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (payload: CategoryFormValues) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return createCategory(context, {
        name: payload.name,
        description: payload.description || undefined,
        parentCategoryId: payload.parentCategoryId || undefined,
      });
    },
    onSuccess: async (createdCategory) => {
      showSuccess("Đã tạo danh mục");
      setSelectedCategoryId(createdCategory.id);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["categories", context?.organizationId],
        }),
        queryClient.invalidateQueries({ queryKey: baseKey }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const createSupplierMutation = useMutation({
    mutationFn: async (payload: SupplierFormValues) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return createSupplier(context, {
        code: payload.code?.trim() || null,
        name: payload.name,
        contactPerson: payload.contactPerson?.trim() || null,
        phone: payload.phone?.trim() || null,
        email: payload.email?.trim() || null,
        address: payload.address?.trim() || null,
        notes: payload.notes?.trim() || null,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã tạo nhà cung cấp");
      await queryClient.invalidateQueries({
        queryKey: ["suppliers", context?.organizationId],
      });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const updateSupplierMutation = useMutation({
    mutationFn: async (
      payload: SupplierFormValues & { supplierId: string }
    ) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return updateSupplier(context, payload.supplierId, {
        code: payload.code?.trim() || null,
        name: payload.name,
        contactPerson: payload.contactPerson?.trim() || null,
        phone: payload.phone?.trim() || null,
        email: payload.email?.trim() || null,
        address: payload.address?.trim() || null,
        notes: payload.notes?.trim() || null,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã cập nhật nhà cung cấp");
      await queryClient.invalidateQueries({
        queryKey: ["suppliers", context?.organizationId],
      });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const deleteSupplierMutation = useMutation({
    mutationFn: async (supplier: Supplier) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      await deleteSupplier(context, supplier.id);
      return supplier;
    },
    onSuccess: async (supplier) => {
      showSuccess(`Đã xoá ${supplier.name}`);
      await queryClient.invalidateQueries({
        queryKey: ["suppliers", context?.organizationId],
      });
      await queryClient.invalidateQueries({ queryKey: baseKey });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async (
      payload: CategoryFormValues & { categoryId: string }
    ) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      return updateCategory(context, payload.categoryId, {
        name: payload.name,
        description: payload.description ?? null,
        parentCategoryId: payload.parentCategoryId ?? null,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã cập nhật danh mục");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["categories", context?.organizationId],
        }),
        queryClient.invalidateQueries({ queryKey: baseKey }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (category: Category) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }

      await deleteCategory(context, category.id);
      return category;
    },
    onSuccess: async (category) => {
      showSuccess(`Đã xoá ${category.name}`);
      if (selectedCategoryId === category.id) {
        setSelectedCategoryId(undefined);
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["categories", context?.organizationId],
        }),
        queryClient.invalidateQueries({ queryKey: baseKey }),
      ]);
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  async function saveProduct(values: ProductFormValues) {
    if (editingProduct) {
      await updateProductMutation.mutateAsync({
        productId: editingProduct.id,
        ...values,
      });
      return;
    }

    await createProductMutation.mutateAsync(values);
  }

  function openCreateProductDialog() {
    setEditingProduct(null);
    setIsProductDialogOpen(true);
  }

  function openEditProductDialog(product: Product) {
    setEditingProduct(product);
    setIsProductDialogOpen(true);
  }

  function closeProductDialog(open: boolean) {
    setIsProductDialogOpen(open);
    if (!open) {
      setEditingProduct(null);
    }
  }

  function resetFilters() {
    setSearchKeyword("");
    setSelectedCategoryId(undefined);
    setActiveOnly(true);
    setPage(1);
  }

  return {
    context,
    isPending,
    searchKeyword,
    setSearchKeyword,
    activeOnly,
    setActiveOnly,
    selectedCategoryId,
    setSelectedCategoryId,
    resetFilters,
    categories: categoriesQuery.data ?? [],
    suppliers: suppliersQuery.data ?? [],
    products,
    pagination,
    page,
    setPage,
    limit,
    setLimit,
    categoriesQuery,
    suppliersQuery,
    productsQuery,
    categoryTree,
    categoryNameById,
    supplierNameById,
    selectedCategoryName: selectedCategoryId
      ? categoryNameById.get(selectedCategoryId) ?? null
      : null,
    isProductDialogOpen,
    editingProduct,
    openCreateProductDialog,
    openEditProductDialog,
    closeProductDialog,
    saveProduct,
    isSavingProduct:
      createProductMutation.isPending || updateProductMutation.isPending,
    deletingProduct,
    setDeletingProduct,
    confirmDeleteProduct: async () => {
      if (!deletingProduct) {
        return;
      }

      await deleteProductMutation.mutateAsync(deletingProduct);
    },
    isDeletingProduct: deleteProductMutation.isPending,
    toggleProductActive: async (product: Product) => {
      await toggleProductActiveMutation.mutateAsync(product);
    },
    isTogglingProductActive: toggleProductActiveMutation.isPending,
    createCategory: async (values: CategoryFormValues) => {
      await createCategoryMutation.mutateAsync(values);
    },
    updateCategory: async (
      categoryId: string,
      values: CategoryFormValues
    ) => {
      await updateCategoryMutation.mutateAsync({ categoryId, ...values });
    },
    deleteCategory: async (category: Category) => {
      await deleteCategoryMutation.mutateAsync(category);
    },
    isSavingCategory:
      createCategoryMutation.isPending || updateCategoryMutation.isPending,
    isDeletingCategory: deleteCategoryMutation.isPending,
    createSupplier: async (values: SupplierFormValues) => {
      await createSupplierMutation.mutateAsync(values);
    },
    updateSupplier: async (supplierId: string, values: SupplierFormValues) => {
      await updateSupplierMutation.mutateAsync({ supplierId, ...values });
    },
    deleteSupplier: async (supplier: Supplier) => {
      await deleteSupplierMutation.mutateAsync(supplier);
    },
    isSavingSupplier:
      createSupplierMutation.isPending || updateSupplierMutation.isPending,
    isDeletingSupplier: deleteSupplierMutation.isPending,
  };
}

export type { CategoryFormValues, ProductFormValues, SupplierFormValues };
