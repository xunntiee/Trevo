import axios from "axios";

export type ApiContext = {
  organizationId: string;
  userId: string;
};

type ApiEnvelope<T> = {
  data: T;
};

type ApiErrorEnvelope = {
  error?: {
    message?: string;
  };
};

export type Category = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  parentCategoryId: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Product = {
  id: string;
  organizationId: string;
  categoryId: string | null;
  name: string;
  sku: string | null;
  barcode: string | null;
  salePrice: number;
  costPrice: number;
  unit: string | null;
  isActive: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type StockTransaction = {
  id: string;
  organizationId: string;
  productId: string;
  type: "in" | "out" | "adjustment";
  quantity: number;
  referenceType: string;
  referenceId: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
};

export type CashflowSummary = {
  income: number;
  expense: number;
  net: number;
};

export type PublicStoreProducts = {
  organization: {
    id: string;
    name: string;
    slug: string | null;
    logo: string | null;
  };
  products: Array<{
    id: string;
    name: string;
    salePrice: number;
    unit: string | null;
    sku: string | null;
    categoryId: string | null;
    categoryName: string | null;
  }>;
};

export type PublicOrderCreated = {
  id: string;
  orderNumber: string;
  total: number;
  status: string;
  paymentStatus: string;
  shippingStatus: string;
  createdAt: string;
};

export type PublicOrderStatus = {
  id: string;
  orderNumber: string;
  total: number;
  status: string;
  paymentStatus: string;
  shippingStatus: string;
  createdAt: string;
  updatedAt: string;
};

type StockTransactionsResponse = {
  data: StockTransaction[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type OrderItem = {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  createdAt: string;
};

export type OrderRecord = {
  id: string;
  organizationId: string;
  customerId: string | null;
  orderNumber: string;
  status: "draft" | "pending" | "confirmed" | "completed" | "cancelled";
  paymentStatus: "pending" | "paid" | "failed" | "refunded";
  shippingStatus: "pending" | "shipping" | "completed" | "cancelled" | "returned";
  paymentMethod: string | null;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  notes: string | null;
  isPublicOrder: boolean;
  deliveryInfo: string | null;
  createdBy: string | null;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
};

type PaginatedResponse<T> = {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

type StockQuantitiesResponse = {
  quantities: Record<string, number>;
};

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

const api = axios.create({
  baseURL: `${apiBaseUrl}/api/v1`,
  withCredentials: true,
});

const publicApi = axios.create({
  baseURL: `${apiBaseUrl}/api/public`,
  withCredentials: true,
});

function withContext(context: ApiContext) {
  return {
    headers: {
      "x-organization-id": context.organizationId,
      "x-user-id": context.userId,
    },
  };
}

export async function listCategories(context: ApiContext) {
  const response = await api.get<ApiEnvelope<Category[]>>(
    "/categories",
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
  const response = await api.delete<{ success: boolean }>(
    `/categories/${categoryId}`,
    withContext(context),
  );
  return response.data;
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
  const response = await api.get<ApiEnvelope<Product[]>>(
    "/products",
    {
      ...withContext(context),
      params: {
        search: filters?.search || undefined,
        categoryId: filters?.categoryId || undefined,
        includeInactive: filters?.includeInactive ? "true" : undefined,
      },
    },
  );
  return response.data.data;
}

export async function createProduct(
  context: ApiContext,
  payload: {
    name: string;
    categoryId?: string;
    sku?: string;
    salePrice: number;
    costPrice: number;
    unit?: string;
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
    salePrice?: number;
    costPrice?: number;
    unit?: string | null;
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
  const response = await api.delete<{ success: boolean }>(
    `/products/${productId}`,
    withContext(context),
  );
  return response.data;
}

export async function getStockQuantities(
  context: ApiContext,
  productIds?: string[],
) {
  const response = await api.get<StockQuantitiesResponse>(
    "/stocks/quantities",
    {
      ...withContext(context),
      params:
        productIds && productIds.length > 0
          ? { productIds: productIds.join(",") }
          : undefined,
    },
  );
  return response.data;
}

export async function listStockTransactions(context: ApiContext) {
  const response = await api.get<StockTransactionsResponse>(
    "/stocks/transactions",
    withContext(context),
  );
  return response.data;
}

export async function createStockTransaction(
  context: ApiContext,
  payload: {
    productId: string;
    type: "in" | "out" | "adjustment";
    quantity: number;
    notes?: string;
  },
) {
  const response = await api.post<StockTransaction>(
    "/stocks/transactions",
    payload,
    withContext(context),
  );
  return response.data;
}

export async function getCashflowSummary(context: ApiContext) {
  const response = await api.get<CashflowSummary>(
    "/cashflow/summary",
    withContext(context),
  );
  return response.data;
}

export async function listOrders(context: ApiContext) {
  const response = await api.get<PaginatedResponse<OrderRecord>>(
    "/orders",
    withContext(context),
  );
  return response.data;
}

export async function updateOrderStatus(
  context: ApiContext,
  orderId: string,
  payload: {
    status?: "draft" | "pending" | "confirmed" | "completed" | "cancelled";
    paymentStatus?: "pending" | "paid" | "failed" | "refunded";
    shippingStatus?: "pending" | "shipping" | "completed" | "cancelled" | "returned";
    notes?: string | null;
  },
) {
  const response = await api.patch<OrderRecord>(
    `/orders/${orderId}/status`,
    payload,
    withContext(context),
  );
  return response.data;
}

export async function listPublicStoreProducts(orgSlug: string) {
  const response = await publicApi.get<ApiEnvelope<PublicStoreProducts>>(
    `/${orgSlug}/products`,
  );
  return response.data.data;
}

export async function createPublicOrder(
  orgSlug: string,
  payload: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    notes?: string;
    items: Array<{ productId: string; quantity: number }>;
  },
) {
  const response = await publicApi.post<ApiEnvelope<PublicOrderCreated>>(
    `/${orgSlug}/orders`,
    payload,
  );
  return response.data.data;
}

export async function getPublicOrderStatus(orgSlug: string, orderId: string) {
  const response = await publicApi.get<ApiEnvelope<PublicOrderStatus>>(
    `/${orgSlug}/orders/${orderId}/status`,
  );
  return response.data.data;
}

export function getApiErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as ApiErrorEnvelope | undefined;
    return body?.error?.message ?? error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Unexpected error";
}
