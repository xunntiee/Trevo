import axios from "axios";
import type {
  WorkspaceAccessSummary,
  WorkspacePermissionMatrix,
} from "@/lib/workspace-permissions";
import { runtimeApiBaseUrl } from "@/lib/runtime-base-url";

export type ApiContext = {
  organizationId: string;
  userId: string;
};

export type ApiEnvelope<T, M = unknown> = {
  success?: boolean;
  data: T;
  meta?: M;
};

export type ApiErrorEnvelope = {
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

export type Supplier = {
  id: string;
  organizationId: string;
  code: string | null;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  createdBy: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  activeProductCount: number;
};

export type SupplierDetail = Supplier & {
  payableSummary: {
    totalPayable: number;
    overduePayable: number;
    openPayableCount: number;
    nextDueDate: string | null;
  };
  linkedProducts: Array<{
    id: string;
    name: string;
    sku: string | null;
    currentStock: number;
    costPrice: number;
    salePrice: number;
    imageUrl: string | null;
    updatedAt: string;
    isActive: boolean;
  }>;
  stockSummary: {
    linkedInventoryUnits: number;
    linkedInventoryCostValue: number;
    stockInCount: number;
    stockInQuantity: number;
    lastStockInAt: string | null;
  };
  recentStockTransactions: Array<{
    id: string;
    productId: string;
    productName: string;
    productSku: string | null;
    quantity: number;
    notes: string | null;
    referenceType: string;
    referenceId: string | null;
    createdAt: string;
  }>;
};

export type Promotion = {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  description: string | null;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderSubtotal: number;
  maxDiscountAmount: number | null;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
  isCurrentlyActive: boolean;
  createdBy: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StockTransaction = {
  id: string;
  organizationId: string;
  productId: string;
  supplierId: string | null;
  type: "in" | "out" | "adjustment";
  quantity: number;
  referenceType: string;
  referenceId: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
};

export type PurchaseOrder = {
  id: string;
  organizationId: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string | null;
  purchaseNumber: string;
  status:
    | "draft"
    | "ordered"
    | "partially_received"
    | "received"
    | "cancelled";
  notes: string | null;
  totalCost: number;
  orderedAt: string | null;
  receivedAt: string | null;
  cancelledAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  totalQuantity: number;
  totalReceivedQuantity: number;
  pendingQuantity: number;
};

export type PurchaseOrderDetail = PurchaseOrder & {
  supplier: {
    id: string;
    name: string;
    code: string | null;
    contactPerson: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
  };
  items: Array<{
    id: string;
    purchaseOrderId: string;
    productId: string;
    productName: string;
    productSku: string | null;
    productUnit: string | null;
    quantity: number;
    receivedQuantity: number;
    pendingQuantity: number;
    unitCost: number;
    subtotal: number;
    createdAt: string;
  }>;
  payable: {
    id: string;
    documentCode: string;
    documentDate: string;
    dueDate: string;
    currency: string;
    totalAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    status: "unpaid" | "partial" | "paid" | "overdue" | "cancelled";
    notes: string | null;
  } | null;
  expenseRecord: {
    id: string;
    amount: number;
    completedDate: string | null;
  } | null;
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
  receivableSummary: {
    totalReceivable: number;
    overdueReceivable: number;
    openReceivableCount: number;
    nextDueDate: string | null;
  };
  stats: {
    orderCount: number;
    lifetimeValue: number;
    lastOrderAt: string | null;
  };
  loyaltyEntries: Array<{
    id: string;
    entryType: "adjustment" | "earn" | "expire" | "redeem" | "revoke" | string;
    referenceType: "adjustment" | "order" | "redeem" | string | null;
    referenceId: string | null;
    points: number;
    balanceAfter: number;
    note: string | null;
    createdAt: string;
  }>;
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

export type CustomerLoyaltyRedemption = {
  customer: Customer;
  loyaltyEntry: {
    id: string;
    entryType: "adjustment" | "earn" | "expire" | "redeem" | "revoke" | string;
    referenceType: "adjustment" | "order" | "redeem" | string | null;
    referenceId: string | null;
    points: number;
    balanceAfter: number;
    note: string | null;
    createdAt: string;
  };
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
    paymentProvider: "sepay";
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
    availableStock: number;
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
  provider: "sepay";
  paymentAction: "qr_code";
  paymentToken: string;
  providerTransactionId: string;
  expiresInSeconds: number;
  paymentUrl: string;
  paymentQrUrl: string;
  transferContent: string;
  bankCode: string;
  bankAccount: string;
  accountName: string | null;
};

export type OrderGatewayPaymentInit = {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
  provider: "sepay";
  paymentAction: "qr_code";
  paymentToken: string;
  providerTransactionId: string;
  expiresInSeconds: number;
  paymentUrl: string;
  paymentQrUrl: string;
  transferContent: string;
  bankCode: string;
  bankAccount: string;
  accountName: string | null;
};

export type StockTransactionsResponse = {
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
  promotionCode: string | null;
  promotionName: string | null;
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
  deliveryInfo: unknown;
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
    deletedAt: string | null;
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
  publicPayment?: {
    provider: string;
    providerTransactionId: string;
    status: string;
    initiatedAt: string;
  } | null;
  receivable: {
    id: string;
    documentCode: string;
    documentDate: string;
    dueDate: string;
    currency: string;
    totalAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    status: "unpaid" | "partial" | "paid" | "overdue" | "cancelled";
    notes: string | null;
  } | null;
  timeline: Array<{
    id: string;
    action: string;
    beforeData: unknown;
    afterData: unknown;
    createdAt: string;
    actorUserId: string | null;
    actorName: string | null;
  }>;
};

export type PaginatedResponse<T> = {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type StockQuantitiesResponse = {
  quantities: Record<string, number>;
};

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

const apiBaseUrl = runtimeApiBaseUrl;

export const api = axios.create({
  baseURL: `${apiBaseUrl}/api/v1`,
  withCredentials: true,
  timeout: 30_000,
});

export const publicApi = axios.create({
  baseURL: `${apiBaseUrl}/api/public`,
  withCredentials: true,
  timeout: 30_000,
});

const MAX_RETRIES = 3;
const RETRYABLE_STATUS = new Set([502, 503, 504]);
const IDEMPOTENT_METHODS = new Set(["get", "head", "options"]);

function attachRetry(instance: typeof api) {
  instance.interceptors.response.use(
    (response) => response,
    async (error) => {
      const config = error.config as
        | (typeof error.config & { __retryCount?: number })
        | undefined;
      if (!config) {
        return Promise.reject(error);
      }

      const method = (config.method ?? "get").toLowerCase();
      if (!IDEMPOTENT_METHODS.has(method)) {
        return Promise.reject(error);
      }

      const isNetworkError = !error.response;
      const isRetryableStatus =
        error.response && RETRYABLE_STATUS.has(error.response.status);

      if (!isNetworkError && !isRetryableStatus) {
        return Promise.reject(error);
      }

      config.__retryCount = (config.__retryCount ?? 0) + 1;
      if (config.__retryCount > MAX_RETRIES) {
        return Promise.reject(error);
      }

      const delay = Math.min(1000 * 2 ** (config.__retryCount - 1), 4000);
      await new Promise((resolve) => setTimeout(resolve, delay));
      return instance.request(config);
    },
  );
}

attachRetry(api);
attachRetry(publicApi);

export function withContext(context: ApiContext) {
  return {
    headers: {
      "x-organization-id": context.organizationId,
    },
  };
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
