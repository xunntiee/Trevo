import axios from "axios";
import {
  countEnabledWorkspacePermissions,
  normalizeWorkspacePermissionMatrix,
  type WorkspaceAccessSummary,
  type WorkspacePermissionMatrix,
} from "@/lib/workspace-permissions";
import { runtimeApiBaseUrl } from "@/lib/runtime-base-url";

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
  shortDescription: string | null;
  description: string | null;
  internalNote: string | null;
  brand: string | null;
  supplierRef: string | null;
  salePrice: number;
  listPrice: number;
  currentSellingPrice: number;
  compareAtPrice: number | null;
  promoPrice: number | null;
  promoStartAt: string | null;
  promoEndAt: string | null;
  costPrice: number;
  currentStock: number;
  unit: string | null;
  imageUrl: string | null;
  minOrderQty: number;
  maxOrderQty: number | null;
  orderQtyStep: number;
  packSize: number | null;
  caseSize: number | null;
  reorderPoint: number | null;
  lowStockThreshold: number | null;
  safetyStock: number | null;
  taxCode: string | null;
  isPublic: boolean;
  isFeatured: boolean;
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
  customerCode: string | null;
  name: string;
  customerType: "retail" | "wholesale" | "distributor" | "company";
  status: "active" | "blocked" | "archived";
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  companyName: string | null;
  taxCode: string | null;
  contactPerson: string | null;
  avatarUrl: string | null;
  sourceChannel: string | null;
  preferredPaymentMethod: string | null;
  paymentTermsDays: number | null;
  creditLimit: number;
  currentDebt: number;
  loyaltyTier: string | null;
  loyaltyPoints: number;
  lastPurchasedAt: string | null;
  createdBy: string | null;
  assignedTo: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerDetail = {
  customer: Customer;
  stats: {
    orderCount: number;
    lifetimeValue: number;
    lastOrderAt: string | null;
  };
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
  categoryName?: string;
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
  categoryName?: string;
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
  avatarUrl?: string | null;
  memberCode?: string | null;
  employeeCode?: string | null;
  jobTitle?: string | null;
  phone?: string | null;
  address?: string | null;
  status?: string | null;
  departmentId?: string | null;
  departmentName?: string | null;
  jobRoleId?: string | null;
  jobRoleName?: string | null;
  joinedAt?: string | null;
  assignedOrderCount?: number;
  assignedCustomerCount?: number;
};

export type WorkspaceDepartment = {
  id: string;
  organizationId: string;
  code: string | null;
  name: string;
  description: string | null;
  parentDepartmentId: string | null;
  managerMemberId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceJobRole = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  permissions: WorkspacePermissionMatrix;
  enabledPermissionCount: number;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceDepartmentPayload = {
  name: string;
  code?: string | null;
  description?: string | null;
  parentDepartmentId?: string | null;
  managerMemberId?: string | null;
  isActive?: boolean;
};

export type WorkspaceJobRolePayload = {
  name: string;
  description?: string | null;
  permissions?: WorkspacePermissionMatrix;
  isActive?: boolean;
};

export type WorkspaceMemberProfilePayload = {
  avatarUrl?: string | null;
  memberCode?: string | null;
  employeeCode?: string | null;
  jobTitle?: string | null;
  phone?: string | null;
  address?: string | null;
  status?: string | null;
  departmentId?: string | null;
  jobRoleId?: string | null;
  joinedAt?: string | null;
};

export type WorkspaceAccess = WorkspaceAccessSummary;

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
    listPrice: number;
    currentSellingPrice: number;
    promoPrice: number | null;
    unit: string | null;
    sku: string | null;
    imageUrl: string | null;
    minOrderQty: number;
    maxOrderQty: number | null;
    orderQtyStep: number;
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
  providerTransactionId: string;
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
  productSku: string | null;
  productUnit: string | null;
  productImageUrl: string | null;
  quantity: number;
  unitPrice: number;
  listPrice: number;
  sellingPrice: number;
  discountAmount: number;
  taxAmount: number;
  priceSource: string;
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
  source: string;
  salesChannel: string | null;
  subtotal: number;
  discountAmount: number;
  itemDiscountTotal: number;
  taxTotal: number;
  shippingFee: number;
  total: number;
  notes: string | null;
  packingNotes: string | null;
  shippingNotes: string | null;
  cancelReason: string | null;
  refundReason: string | null;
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

const apiBaseUrl = runtimeApiBaseUrl;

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
  },
) {
  const response = await api.get<
    ApiEnvelope<StockTransaction[], { pagination: StockTransactionsResponse["pagination"] }>
  >(
    "/stocks/transactions",
    {
      ...withContext(context),
      params: {
        page: params?.page,
        limit: params?.limit,
        productId: params?.productId,
      },
    },
  );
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

export async function listIncomes(
  context: ApiContext,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    status?: "all" | "pending" | "completed";
  },
) {
  const response = await api.get<
    ApiEnvelope<IncomeRecord[], { pagination: PaginatedResponse<IncomeRecord>["pagination"] }>
  >(
    "/cashflow/incomes",
    {
      ...withContext(context),
      params: {
        page: params?.page,
        limit: params?.limit,
        search: params?.search || undefined,
        categoryId: params?.categoryId || undefined,
        status: params?.status && params.status !== "all" ? params.status : undefined,
      },
    },
  );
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

export async function listExpenses(
  context: ApiContext,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    status?: "all" | "pending" | "completed";
  },
) {
  const response = await api.get<
    ApiEnvelope<ExpenseRecord[], { pagination: PaginatedResponse<ExpenseRecord>["pagination"] }>
  >(
    "/cashflow/expenses",
    {
      ...withContext(context),
      params: {
        page: params?.page,
        limit: params?.limit,
        search: params?.search || undefined,
        categoryId: params?.categoryId || undefined,
        status: params?.status && params.status !== "all" ? params.status : undefined,
      },
    },
  );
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
    customerCode?: string;
    customerType?: "retail" | "wholesale" | "distributor" | "company";
    status?: "active" | "blocked" | "archived";
    phone?: string;
    email?: string;
    address?: string;
    notes?: string;
    companyName?: string;
    taxCode?: string;
    contactPerson?: string;
    avatarUrl?: string;
    sourceChannel?: string;
    preferredPaymentMethod?: string;
    paymentTermsDays?: number;
    creditLimit?: number;
    currentDebt?: number;
    loyaltyTier?: string;
    loyaltyPoints?: number;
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
    customerCode?: string | null;
    customerType?: "retail" | "wholesale" | "distributor" | "company";
    status?: "active" | "blocked" | "archived";
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    notes?: string | null;
    companyName?: string | null;
    taxCode?: string | null;
    contactPerson?: string | null;
    avatarUrl?: string | null;
    sourceChannel?: string | null;
    preferredPaymentMethod?: string | null;
    paymentTermsDays?: number | null;
    creditLimit?: number | null;
    currentDebt?: number | null;
    loyaltyTier?: string | null;
    loyaltyPoints?: number | null;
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

export async function getWorkspaceAccess(context: ApiContext) {
  const response = await api.get<ApiEnvelope<WorkspaceAccess>>(
    "/workspace/access",
    withContext(context),
  );
  return {
    ...response.data.data,
    permissions: normalizeWorkspacePermissionMatrix(response.data.data.permissions),
    enabledPermissionCount:
      response.data.data.enabledPermissionCount ??
      countEnabledWorkspacePermissions(
        normalizeWorkspacePermissionMatrix(response.data.data.permissions),
      ),
  };
}

export async function listWorkspaceDepartments(context: ApiContext) {
  const response = await api.get<ApiEnvelope<WorkspaceDepartment[]>>(
    "/workspace/departments",
    withContext(context),
  );
  return response.data.data;
}

export async function listWorkspaceJobRoles(context: ApiContext) {
  const response = await api.get<ApiEnvelope<WorkspaceJobRole[]>>(
    "/workspace/job-roles",
    withContext(context),
  );
  return response.data.data.map((role) => ({
    ...role,
    permissions: normalizeWorkspacePermissionMatrix(role.permissions),
    enabledPermissionCount:
      role.enabledPermissionCount ??
      countEnabledWorkspacePermissions(normalizeWorkspacePermissionMatrix(role.permissions)),
  }));
}

export async function createWorkspaceDepartment(
  context: ApiContext,
  payload: WorkspaceDepartmentPayload,
) {
  const response = await api.post<ApiEnvelope<WorkspaceDepartment>>(
    "/workspace/departments",
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function updateWorkspaceDepartment(
  context: ApiContext,
  departmentId: string,
  payload: WorkspaceDepartmentPayload,
) {
  const response = await api.patch<ApiEnvelope<WorkspaceDepartment>>(
    `/workspace/departments/${departmentId}`,
    payload,
    withContext(context),
  );
  return response.data.data;
}

export async function deleteWorkspaceDepartment(
  context: ApiContext,
  departmentId: string,
) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(
    `/workspace/departments/${departmentId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function createWorkspaceJobRole(
  context: ApiContext,
  payload: WorkspaceJobRolePayload,
) {
  const response = await api.post<ApiEnvelope<WorkspaceJobRole>>(
    "/workspace/job-roles",
    payload,
    withContext(context),
  );
  return {
    ...response.data.data,
    permissions: normalizeWorkspacePermissionMatrix(response.data.data.permissions),
    enabledPermissionCount:
      response.data.data.enabledPermissionCount ??
      countEnabledWorkspacePermissions(
        normalizeWorkspacePermissionMatrix(response.data.data.permissions),
      ),
  };
}

export async function updateWorkspaceJobRole(
  context: ApiContext,
  jobRoleId: string,
  payload: WorkspaceJobRolePayload,
) {
  const response = await api.patch<ApiEnvelope<WorkspaceJobRole>>(
    `/workspace/job-roles/${jobRoleId}`,
    payload,
    withContext(context),
  );
  return {
    ...response.data.data,
    permissions: normalizeWorkspacePermissionMatrix(response.data.data.permissions),
    enabledPermissionCount:
      response.data.data.enabledPermissionCount ??
      countEnabledWorkspacePermissions(
        normalizeWorkspacePermissionMatrix(response.data.data.permissions),
      ),
  };
}

export async function deleteWorkspaceJobRole(
  context: ApiContext,
  jobRoleId: string,
) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(
    `/workspace/job-roles/${jobRoleId}`,
    withContext(context),
  );
  return response.data.data;
}

export async function updateWorkspaceMemberProfile(
  context: ApiContext,
  memberId: string,
  payload: WorkspaceMemberProfilePayload,
) {
  const response = await api.patch<ApiEnvelope<WorkspaceMember>>(
    `/workspace/members/${memberId}/profile`,
    payload,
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
  providerTransactionId: string;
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

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export type DashboardSummaryMetrics = {
  revenue: number;
  orderCount: number;
  unitsSold: number;
  newCustomers: number;
  processingOrders: number;
  paidRevenue: number;
  refundAmount: number;
  pendingPaymentCount: number;
  activeCustomers: number;
  repeatCustomers: number;
  averageCustomerSpend: number;
};

export type DashboardSummary = {
  current: DashboardSummaryMetrics;
  previous: DashboardSummaryMetrics;
  cashflow: {
    current: CashflowSummary;
    previous: CashflowSummary;
  };
};

export type DashboardChartRow = {
  date: string;
  revenue: number;
  profit: number;
  orders: number;
  newCustomers: number;
  cashIn: number;
  cashOut: number;
  cashNet: number;
  buyers: number;
};

export type DashboardTopCustomer = {
  key: string;
  name: string;
  revenue: number;
  orders: number;
};

export type DashboardTopProduct = {
  key: string;
  name: string;
  quantity: number;
  revenue: number;
};

export type DashboardStockRisk = {
  id: string;
  name: string;
  currentStock: number;
  reorderPoint: number | null;
  lowStockThreshold: number | null;
};

export async function getDashboardSummary(
  context: ApiContext,
  params: { from?: string; to?: string; previousFrom?: string; previousTo?: string },
) {
  const response = await api.get<ApiEnvelope<DashboardSummary>>("/dashboard/summary", {
    ...withContext(context),
    params,
  });
  return response.data.data;
}

export async function getDashboardChart(
  context: ApiContext,
  params: { from: string; to: string },
) {
  const response = await api.get<ApiEnvelope<DashboardChartRow[]>>("/dashboard/chart", {
    ...withContext(context),
    params,
  });
  return response.data.data;
}

export async function getDashboardTopCustomers(
  context: ApiContext,
  params?: { from?: string; to?: string },
) {
  const response = await api.get<ApiEnvelope<DashboardTopCustomer[]>>("/dashboard/top-customers", {
    ...withContext(context),
    params,
  });
  return response.data.data;
}

export async function getDashboardTopProducts(
  context: ApiContext,
  params?: { from?: string; to?: string },
) {
  const response = await api.get<ApiEnvelope<DashboardTopProduct[]>>("/dashboard/top-products", {
    ...withContext(context),
    params,
  });
  return response.data.data;
}

export async function getDashboardStockRisk(context: ApiContext) {
  const response = await api.get<ApiEnvelope<DashboardStockRisk[]>>(
    "/dashboard/stock-risk",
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
