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

type StockTransactionsResponse = {
  data: StockTransaction[];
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

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000"}/api/v1`,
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
