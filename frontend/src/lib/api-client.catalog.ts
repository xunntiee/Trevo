import type {
  ApiContext,
  ApiEnvelope,
  Category,
  PaginatedResponse,
  PurchaseOrder,
  PurchaseOrderDetail,
  Promotion,
  Product,
  Supplier,
  SupplierDetail,
  StockQuantitiesResponse,
  StockTransaction,
  StockTransactionsResponse,
} from "@/lib/api-client.core";
import { api, withContext } from "@/lib/api-client.core";

export async function listCategories(context: ApiContext) {
  const response = await api.get<ApiEnvelope<Category[]>>(
    "/categories",
    withContext(context),
  );
  return response.data.data;
}

export async function listSuppliers(
  context: ApiContext,
  params?: { search?: string }
) {
  const response = await api.get<ApiEnvelope<Supplier[]>>(
    "/suppliers",
    {
      ...withContext(context),
      params: {
        search: params?.search || undefined,
      },
    },
  );
  return response.data.data;
}

export async function createSupplier(
  context: ApiContext,
  payload: {
    code?: string | null;
    name: string;
    contactPerson?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    notes?: string | null;
  },
) {
  const response = await api.post<ApiEnvelope<Supplier>>(
    "/suppliers",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function getSupplierById(context: ApiContext, supplierId: string) {
  const response = await api.get<ApiEnvelope<SupplierDetail>>(
    `/suppliers/${supplierId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function listPurchaseOrders(
  context: ApiContext,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    supplierId?: string;
    status?:
      | "draft"
      | "ordered"
      | "partially_received"
      | "received"
      | "cancelled"
      | "all";
  },
) {
  const response = await api.get<
    ApiEnvelope<PurchaseOrder[], { pagination: PaginatedResponse<PurchaseOrder>["pagination"] }>
  >("/purchase-orders", {
    ...withContext(context),
    params: {
      page: params?.page,
      limit: params?.limit,
      search: params?.search || undefined,
      supplierId: params?.supplierId || undefined,
      status: params?.status && params.status !== "all" ? params.status : undefined,
    },
  });
  return {
    data: response.data.data,
    pagination: response.data.meta?.pagination ?? {
      page: params?.page ?? 1,
      limit: params?.limit ?? 20,
      total: response.data.data.length,
      totalPages: 1,
    },
  };
}

export async function getPurchaseOrderById(context: ApiContext, purchaseOrderId: string) {
  const response = await api.get<ApiEnvelope<PurchaseOrderDetail>>(
    `/purchase-orders/${purchaseOrderId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function createPurchaseOrder(
  context: ApiContext,
  payload: {
    supplierId: string;
    notes?: string | null;
    items: Array<{
      productId: string;
      quantity: number;
      unitCost?: number;
    }>;
  },
) {
  const response = await api.post<ApiEnvelope<PurchaseOrder>>(
    "/purchase-orders",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function markPurchaseOrderOrdered(
  context: ApiContext,
  purchaseOrderId: string,
) {
  const response = await api.post<ApiEnvelope<PurchaseOrderDetail>>(
    `/purchase-orders/${purchaseOrderId}/order`,
    {},
    withContext(context),
  );
  return response.data.data;
}

export async function receivePurchaseOrder(
  context: ApiContext,
  purchaseOrderId: string,
  payload?: {
    items?: Array<{
      itemId: string;
      quantity: number;
    }>;
  },
) {
  const response = await api.post<ApiEnvelope<PurchaseOrderDetail>>(
    `/purchase-orders/${purchaseOrderId}/receive`,
    payload ?? {},
    withContext(context),
  );
  return response.data.data;
}

export async function cancelPurchaseOrder(context: ApiContext, purchaseOrderId: string) {
  const response = await api.post<ApiEnvelope<PurchaseOrderDetail>>(
    `/purchase-orders/${purchaseOrderId}/cancel`,
    {},
    withContext(context),
  );
  return response.data.data;
}

export async function listPromotions(
  context: ApiContext,
  params?: { search?: string; active?: "all" | "active" | "inactive" }
) {
  const response = await api.get<ApiEnvelope<Promotion[]>>(
    "/promotions",
    {
      ...withContext(context),
      params: {
        search: params?.search || undefined,
        active: params?.active && params.active !== "all" ? params.active : undefined,
      },
    },
  );
  return response.data.data;
}

export async function createPromotion(
  context: ApiContext,
  payload: {
    code: string;
    name: string;
    description?: string | null;
    discountType: "percentage" | "fixed";
    discountValue: number;
    minOrderSubtotal?: number;
    maxDiscountAmount?: number | null;
    startsAt?: string | null;
    endsAt?: string | null;
    usageLimit?: number | null;
    isActive?: boolean;
  },
) {
  const response = await api.post<ApiEnvelope<Promotion>>(
    "/promotions",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function updatePromotion(
  context: ApiContext,
  promotionId: string,
  payload: {
    code?: string;
    name?: string;
    description?: string | null;
    discountType?: "percentage" | "fixed";
    discountValue?: number;
    minOrderSubtotal?: number;
    maxDiscountAmount?: number | null;
    startsAt?: string | null;
    endsAt?: string | null;
    usageLimit?: number | null;
    isActive?: boolean;
  },
) {
  const response = await api.patch<ApiEnvelope<Promotion>>(
    `/promotions/${promotionId}`,
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function deletePromotion(context: ApiContext, promotionId: string) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(
    `/promotions/${promotionId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function updateSupplier(
  context: ApiContext,
  supplierId: string,
  payload: {
    code?: string | null;
    name?: string;
    contactPerson?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    notes?: string | null;
  },
) {
  const response = await api.patch<ApiEnvelope<Supplier>>(
    `/suppliers/${supplierId}`,
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function deleteSupplier(context: ApiContext, supplierId: string) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(
    `/suppliers/${supplierId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function createCategory(
  context: ApiContext,
  payload: { name: string; description?: string; parentCategoryId?: string },
) {
  const response = await api.post<ApiEnvelope<Category>>(
    "/categories",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function updateCategory(
  context: ApiContext,
  categoryId: string,
  payload: {
    name?: string;
    description?: string | null;
    parentCategoryId?: string | null;
  },
) {
  const response = await api.patch<ApiEnvelope<Category>>(
    `/categories/${categoryId}`,
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function deleteCategory(context: ApiContext, categoryId: string) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(
    `/categories/${categoryId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function listProducts(context: ApiContext) {
  const response = await api.get<ApiEnvelope<Product[]>>(
    "/products",
    withContext(context),
  );
  return response.data.data;
}

export async function listProductsWithFilters(
  context: ApiContext,
  filters?: {
    search?: string;
    categoryId?: string;
    includeInactive?: boolean;
  },
) {
  const response = await api.get<ApiEnvelope<Product[]>>("/products", {
    ...withContext(context),
    params: {
      search: filters?.search || undefined,
      categoryId: filters?.categoryId || undefined,
      includeInactive: filters?.includeInactive ? "true" : undefined,
    },
  });
  return response.data.data;
}

export async function listProductsPaginated(
  context: ApiContext,
  filters?: {
    search?: string;
    categoryId?: string;
    includeInactive?: boolean;
    page?: number;
    limit?: number;
  },
) {
  const response = await api.get<
    ApiEnvelope<Product[], { pagination: PaginatedResponse<Product>["pagination"] }>
  >("/products", {
    ...withContext(context),
    params: {
      search: filters?.search || undefined,
      categoryId: filters?.categoryId || undefined,
      includeInactive: filters?.includeInactive ? "true" : undefined,
      page: filters?.page,
      limit: filters?.limit,
    },
  });
  return {
    data: response.data.data,
    pagination: response.data.meta?.pagination ?? {
      page: filters?.page ?? 1,
      limit: filters?.limit ?? 20,
      total: response.data.data.length,
      totalPages: 1,
    },
  };
}

export async function createProduct(
  context: ApiContext,
  payload: {
    name: string;
    categoryId?: string;
    sku?: string;
    barcode?: string;
    shortDescription?: string;
    description?: string;
    internalNote?: string;
    brand?: string;
    supplierRef?: string;
    salePrice: number;
    listPrice?: number;
    currentSellingPrice?: number;
    compareAtPrice?: number | null;
    promoPrice?: number | null;
    promoStartAt?: string | null;
    promoEndAt?: string | null;
    costPrice: number;
    unit?: string;
    imageUrl?: string;
    minOrderQty?: number;
    maxOrderQty?: number | null;
    orderQtyStep?: number;
    packSize?: number | null;
    caseSize?: number | null;
    reorderPoint?: number | null;
    lowStockThreshold?: number | null;
    safetyStock?: number | null;
    taxCode?: string;
    isPublic?: boolean;
    isFeatured?: boolean;
  },
) {
  const response = await api.post<ApiEnvelope<Product>>(
    "/products",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function updateProduct(
  context: ApiContext,
  productId: string,
  payload: {
    name?: string;
    categoryId?: string | null;
    sku?: string | null;
    barcode?: string | null;
    shortDescription?: string | null;
    description?: string | null;
    internalNote?: string | null;
    brand?: string | null;
    supplierRef?: string | null;
    salePrice?: number;
    listPrice?: number | null;
    currentSellingPrice?: number | null;
    compareAtPrice?: number | null;
    promoPrice?: number | null;
    promoStartAt?: string | null;
    promoEndAt?: string | null;
    costPrice?: number;
    unit?: string | null;
    imageUrl?: string | null;
    minOrderQty?: number | null;
    maxOrderQty?: number | null;
    orderQtyStep?: number | null;
    packSize?: number | null;
    caseSize?: number | null;
    reorderPoint?: number | null;
    lowStockThreshold?: number | null;
    safetyStock?: number | null;
    taxCode?: string | null;
    isPublic?: boolean;
    isFeatured?: boolean;
    isActive?: boolean;
  },
) {
  const response = await api.patch<ApiEnvelope<Product>>(
    `/products/${productId}`,
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function deleteProduct(context: ApiContext, productId: string) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(
    `/products/${productId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function uploadImage(context: ApiContext, file: File) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post<
    ApiEnvelope<{
      url: string;
      filename: string;
      size: number;
      mimeType: string;
    }>
  >("/uploads/image", formData, {
    ...withContext(context),
    headers: {
      ...withContext(context).headers,
    },
  });

  return response.data.data;
}

export async function getStockQuantities(
  context: ApiContext,
  productIds?: string[],
) {
  const response = await api.get<ApiEnvelope<StockQuantitiesResponse>>(
    "/stocks/quantities",
    {
      ...withContext(context),
      params:
        productIds && productIds.length > 0
          ? { productIds: productIds.join(",") }
          : undefined,
    },
  );
  return response.data.data;
}

export async function listStockTransactions(
  context: ApiContext,
  params?: {
    page?: number;
    limit?: number;
    productId?: string;
    supplierId?: string;
  },
) {
  const response = await api.get<
    ApiEnvelope<StockTransaction[], { pagination: StockTransactionsResponse["pagination"] }>
  >("/stocks/transactions", {
    ...withContext(context),
    params: {
      page: params?.page,
      limit: params?.limit,
      productId: params?.productId,
      supplierId: params?.supplierId,
    },
  });
  return {
    data: response.data.data,
    pagination: response.data.meta?.pagination ?? {
      page: params?.page ?? 1,
      limit: params?.limit ?? 20,
      total: response.data.data.length,
      totalPages: 1,
    },
  };
}

export async function createStockTransaction(
  context: ApiContext,
  payload: {
    productId: string;
    supplierId?: string;
    type: "in" | "out" | "adjustment";
    quantity: number;
    notes?: string;
  },
) {
  const response = await api.post<ApiEnvelope<StockTransaction>>(
    "/stocks/transactions",
    payload,
    withContext(context),
  );
  return response.data.data;
}
