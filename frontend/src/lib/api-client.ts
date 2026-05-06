import axios from "axios";

export type ApiContext = {
  organizationId: string;
  userId: string;
};

type ApiEnvelope<T, M = unknown> = {
  success?: boolean;
  data: T;
  meta?: M;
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
  currentStock: number;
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

export type Customer = {
  id: string;
  organizationId: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  createdBy: string | null;
  assignedTo: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerDetail = {
  customer: Customer;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: "draft" | "pending" | "confirmed" | "completed" | "cancelled";
    paymentStatus: "pending" | "paid" | "failed" | "refunded";
    shippingStatus: "pending" | "shipping" | "completed" | "cancelled" | "returned";
    total: number;
    createdAt: string;
  }>;
};

export type IncomeRecord = {
  id: string;
  organizationId: string;
  name: string;
  categoryId: string;
  referenceId: string | null;
  amount: number;
  expectedDate: string;
  receivedDate: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseRecord = {
  id: string;
  organizationId: string;
  name: string;
  categoryId: string;
  referenceId: string | null;
  amount: number;
  dueDate: string;
  completedDate: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApiKeyRecord = {
  id: string;
  name: string;
  keyPrefix: string;
  allowedIps: string | null;
  allowedOrigins: string | null;
  expiresAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
};

export type ApiKeyCreated = {
  id: string;
  name: string;
  keyPrefix: string;
  expiresAt: string | null;
  createdAt: string;
  allowedIps: string | null;
  allowedOrigins: string | null;
  rawKey: string;
};

export type WorkspaceMember = {
  memberId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  assignedOrderCount?: number;
  assignedCustomerCount?: number;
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

export type PublicPaymentInit = {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
  paymentToken: string;
  expiresInSeconds: number;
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
  customer?: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
  } | null;
};

export type OrderDetail = OrderRecord & {
  customer?: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    address: string | null;
    notes: string | null;
  } | null;
  assignedMember?: {
    memberId: string;
    userId: string;
    name: string;
    email: string;
    role: string;
  } | null;
  organization?: {
    id: string;
    name: string;
    slug: string | null;
    logo: string | null;
  } | null;
  timeline: Array<{
    id: string;
    action: string;
    beforeData: string | null;
    afterData: string | null;
    createdAt: string;
    actorUserId: string | null;
    actorName: string | null;
  }>;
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
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(
    `/products/${productId}`,
    withContext(context),
  );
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

export async function listStockTransactions(context: ApiContext) {
  const response = await api.get<
    ApiEnvelope<StockTransaction[], { pagination: StockTransactionsResponse["pagination"] }>
  >(
    "/stocks/transactions",
    withContext(context),
  );
  return {
    data: response.data.data,
    pagination: response.data.meta?.pagination ?? {
      page: 1,
      limit: 20,
      total: response.data.data.length,
      totalPages: 1,
    },
  };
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
  const response = await api.post<ApiEnvelope<StockTransaction>>(
    "/stocks/transactions",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function getCashflowSummary(context: ApiContext) {
  const response = await api.get<ApiEnvelope<CashflowSummary>>(
    "/cashflow/summary",
    withContext(context),
  );
  return response.data.data;
}

export async function getCashflowSummaryWithRange(
  context: ApiContext,
  params?: { from?: string; to?: string },
) {
  const response = await api.get<ApiEnvelope<CashflowSummary>>("/cashflow/summary", {
    ...withContext(context),
    params: {
      from: params?.from,
      to: params?.to,
    },
  });
  return response.data.data;
}

export async function listIncomes(context: ApiContext) {
  const response = await api.get<
    ApiEnvelope<IncomeRecord[], { pagination: PaginatedResponse<IncomeRecord>["pagination"] }>
  >(
    "/cashflow/incomes",
    withContext(context),
  );
  return {
    data: response.data.data,
    pagination: response.data.meta?.pagination ?? {
      page: 1,
      limit: 20,
      total: response.data.data.length,
      totalPages: 1,
    },
  };
}

export async function listExpenses(context: ApiContext) {
  const response = await api.get<
    ApiEnvelope<ExpenseRecord[], { pagination: PaginatedResponse<ExpenseRecord>["pagination"] }>
  >(
    "/cashflow/expenses",
    withContext(context),
  );
  return {
    data: response.data.data,
    pagination: response.data.meta?.pagination ?? {
      page: 1,
      limit: 20,
      total: response.data.data.length,
      totalPages: 1,
    },
  };
}

export async function syncOrdersToIncomes(context: ApiContext) {
  const response = await api.post<ApiEnvelope<{ syncedCount: number; message: string }>>(
    "/cashflow/sync/orders-to-incomes",
    {},
    withContext(context),
  );
  return response.data.data;
}

export async function syncStockInToExpenses(context: ApiContext) {
  const response = await api.post<ApiEnvelope<{ syncedCount: number; message: string }>>(
    "/cashflow/sync/stock-in-to-expenses",
    {},
    withContext(context),
  );
  return response.data.data;
}

export async function listCustomers(
  context: ApiContext,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
  },
) {
  const response = await api.get<
    ApiEnvelope<Customer[], { pagination: PaginatedResponse<Customer>["pagination"] }>
  >(
    "/customers",
    {
      ...withContext(context),
      params: {
        page: params?.page,
        limit: params?.limit,
        search: params?.search || undefined,
      },
    },
  );
  return {
    data: response.data.data,
    pagination: response.data.meta?.pagination ?? {
      page: 1,
      limit: 20,
      total: response.data.data.length,
      totalPages: 1,
    },
  };
}

export async function getCustomerDetail(context: ApiContext, customerId: string) {
  const response = await api.get<ApiEnvelope<CustomerDetail>>(
    `/customers/${customerId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function createCustomer(
  context: ApiContext,
  payload: {
    name: string;
    phone?: string;
    email?: string;
    address?: string;
    notes?: string;
  },
) {
  const response = await api.post<ApiEnvelope<Customer>>(
    "/customers",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function updateCustomer(
  context: ApiContext,
  customerId: string,
  payload: {
    name?: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    notes?: string | null;
  },
) {
  const response = await api.patch<ApiEnvelope<Customer>>(
    `/customers/${customerId}`,
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function deleteCustomer(context: ApiContext, customerId: string) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(
    `/customers/${customerId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function listOrders(
  context: ApiContext,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: "draft" | "pending" | "confirmed" | "completed" | "cancelled" | "all";
    paymentStatus?: "pending" | "paid" | "failed" | "refunded" | "all";
    shippingStatus?:
      | "pending"
      | "shipping"
      | "completed"
      | "cancelled"
      | "returned"
      | "all";
    assignee?: "all" | "me" | "unassigned";
    assignedMemberId?: string;
    customerId?: string;
  },
) {
  const response = await api.get<
    ApiEnvelope<OrderRecord[], { pagination: PaginatedResponse<OrderRecord>["pagination"] }>
  >(
    "/orders",
    {
      ...withContext(context),
      params: {
        page: params?.page,
        limit: params?.limit,
        search: params?.search || undefined,
        status: params?.status && params.status !== "all" ? params.status : undefined,
        paymentStatus:
          params?.paymentStatus && params.paymentStatus !== "all"
            ? params.paymentStatus
            : undefined,
        shippingStatus:
          params?.shippingStatus && params.shippingStatus !== "all"
            ? params.shippingStatus
            : undefined,
        assignee: params?.assignee && params.assignee !== "all" ? params.assignee : undefined,
        assignedMemberId: params?.assignedMemberId || undefined,
        customerId: params?.customerId || undefined,
      },
    },
  );
  return {
    data: response.data.data,
    pagination: response.data.meta?.pagination ?? {
      page: 1,
      limit: 20,
      total: response.data.data.length,
      totalPages: 1,
    },
  };
}

export async function createOrder(
  context: ApiContext,
  payload: {
    customerId?: string;
    assignedMemberId?: string;
    paymentMethod?: string;
    paymentStatus?: "pending" | "paid" | "failed" | "refunded";
    shippingStatus?: "pending" | "shipping" | "completed" | "cancelled" | "returned";
    discountAmount?: number;
    shippingFee?: number;
    notes?: string;
    recipientName?: string;
    recipientPhone?: string;
    recipientAddress?: string;
    expectedDeliveryAt?: string;
    items: Array<{ productId: string; quantity: number; unitPrice?: number }>;
  },
) {
  const response = await api.post<ApiEnvelope<OrderRecord>>(
    "/orders",
    payload,
    withContext(context)
  );
  return response.data.data;
}

export async function getOrderDetail(context: ApiContext, orderId: string) {
  const response = await api.get<ApiEnvelope<OrderDetail>>(
    `/orders/${orderId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function listWorkspaceMembers(context: ApiContext) {
  const response = await api.get<ApiEnvelope<WorkspaceMember[]>>(
    "/workspace/members",
    withContext(context),
  );
  return response.data.data;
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
  const response = await api.patch<ApiEnvelope<OrderRecord>>(
    `/orders/${orderId}/status`,
    payload,
    withContext(context),
  );
  return response.data.data;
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

export async function initPublicPayment(orgSlug: string, orderId: string) {
  const response = await publicApi.post<ApiEnvelope<PublicPaymentInit>>(
    `/${orgSlug}/orders/${orderId}/payment/init`,
    {},
  );
  return response.data.data;
}

export async function mockPublicPaymentCallback(payload: {
  paymentToken: string;
  status: "paid" | "failed";
}) {
  const response = await publicApi.post<ApiEnvelope<PublicOrderStatus>>(
    "/payments/mock-callback",
    payload,
  );
  return response.data.data;
}

export async function listApiKeys(context: ApiContext) {
  const response = await api.get<ApiEnvelope<ApiKeyRecord[]>>(
    "/api-keys",
    withContext(context),
  );
  return response.data.data;
}

export async function createApiKey(
  context: ApiContext,
  payload: {
    name: string;
    allowedIps?: string[];
    allowedOrigins?: string[];
    expiresAt?: string;
  },
) {
  const response = await api.post<ApiEnvelope<ApiKeyCreated>>(
    "/api-keys",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function revokeApiKey(context: ApiContext, apiKeyId: string) {
  const response = await api.post<ApiEnvelope<{ revoked: boolean }>>(
    `/api-keys/${apiKeyId}/revoke`,
    {},
    withContext(context),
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
