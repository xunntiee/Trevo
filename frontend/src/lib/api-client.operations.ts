import type {
  ApiContext,
  ApiEnvelope,
  CashflowSummary,
  Customer,
  CustomerDetail,
  CustomerLoyaltyRedemption,
  DashboardChartRow,
  DashboardStockRisk,
  DashboardSummary,
  DashboardTopCustomer,
  DashboardTopProduct,
  ExpenseRecord,
  IncomeRecord,
  OrderGatewayPaymentInit,
  OrderDetail,
  OrderRecord,
  PaginatedResponse,
} from "@/lib/api-client.core";
import { api, withContext } from "@/lib/api-client.core";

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
  >("/cashflow/incomes", {
    ...withContext(context),
    params: {
      page: params?.page,
      limit: params?.limit,
      search: params?.search || undefined,
      categoryId: params?.categoryId || undefined,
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
  >("/cashflow/expenses", {
    ...withContext(context),
    params: {
      page: params?.page,
      limit: params?.limit,
      search: params?.search || undefined,
      categoryId: params?.categoryId || undefined,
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
  >("/customers", {
    ...withContext(context),
    params: {
      page: params?.page,
      limit: params?.limit,
      search: params?.search || undefined,
    },
  });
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

export async function redeemCustomerLoyalty(
  context: ApiContext,
  customerId: string,
  payload: {
    points: number;
    note?: string;
  },
) {
  const response = await api.post<ApiEnvelope<CustomerLoyaltyRedemption>>(
    `/customers/${customerId}/loyalty/redeem`,
    payload,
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
  >("/orders", {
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
  });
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
    promotionCode?: string;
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
    withContext(context),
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

export async function initOrderGatewayPayment(context: ApiContext, orderId: string) {
  const response = await api.post<ApiEnvelope<OrderGatewayPaymentInit>>(
    `/orders/${orderId}/payment/init`,
    {},
    withContext(context),
  );
  return response.data.data;
}

export async function returnOrder(
  context: ApiContext,
  orderId: string,
  payload: {
    reason: string;
  },
) {
  const response = await api.post<ApiEnvelope<OrderRecord>>(
    `/orders/${orderId}/return`,
    payload,
    withContext(context),
  );
  return response.data.data;
}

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
  const response = await api.get<ApiEnvelope<DashboardTopCustomer[]>>(
    "/dashboard/top-customers",
    {
      ...withContext(context),
      params,
    },
  );
  return response.data.data;
}

export async function getDashboardTopProducts(
  context: ApiContext,
  params?: { from?: string; to?: string },
) {
  const response = await api.get<ApiEnvelope<DashboardTopProduct[]>>(
    "/dashboard/top-products",
    {
      ...withContext(context),
      params,
    },
  );
  return response.data.data;
}

export async function getDashboardStockRisk(context: ApiContext) {
  const response = await api.get<ApiEnvelope<DashboardStockRisk[]>>(
    "/dashboard/stock-risk",
    withContext(context),
  );
  return response.data.data;
}
