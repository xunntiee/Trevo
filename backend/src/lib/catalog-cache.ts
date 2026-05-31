import { eq } from "drizzle-orm";
import { env } from "../config/env";
import { db } from "../db";
import { organization } from "../db/schema";
import { cache } from "./cache";
import { logger } from "./logger";

type ExternalProductsCacheParams = {
  search?: string;
  categoryId?: string;
  page?: number;
  limit?: number;
};

const CACHE_NAMESPACE = "catalog:v1";

function isCatalogCacheEnabled() {
  return Boolean(env.REDIS_URL);
}

function buildQuerySuffix(params: ExternalProductsCacheParams) {
  const searchParams = new URLSearchParams();

  if (params.search?.trim()) {
    searchParams.set("search", params.search.trim());
  }

  if (params.categoryId?.trim()) {
    searchParams.set("categoryId", params.categoryId.trim());
  }

  searchParams.set("page", String(params.page ?? 1));
  searchParams.set("limit", String(params.limit ?? 20));

  return searchParams.toString();
}

async function getOrganizationSlug(organizationId: string) {
  const org = await db.query.organization.findFirst({
    where: eq(organization.id, organizationId),
    columns: {
      slug: true,
    },
  });

  return org?.slug ?? null;
}

async function runCatalogCacheTask(taskName: string, task: () => Promise<unknown>) {
  try {
    await task();
  } catch (error) {
    logger.warn("Catalog cache task failed", {
      taskName,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}

export function buildPublicProductsCacheKey(orgSlug: string) {
  return `${CACHE_NAMESPACE}:public:products:${orgSlug}`;
}

export function buildExternalProductsCacheKey(
  organizationId: string,
  params: ExternalProductsCacheParams
) {
  return `${CACHE_NAMESPACE}:external:products:${organizationId}:${buildQuerySuffix(params)}`;
}

export function buildExternalProductsCachePrefix(organizationId: string) {
  return `${CACHE_NAMESPACE}:external:products:${organizationId}:`;
}

export function buildExternalCategoriesCacheKey(organizationId: string) {
  return `${CACHE_NAMESPACE}:external:categories:${organizationId}`;
}

export async function invalidateProductCatalogCaches(organizationId: string) {
  if (!isCatalogCacheEnabled()) {
    return;
  }

  await runCatalogCacheTask("invalidate-product-catalog-caches", async () => {
    const orgSlug = await getOrganizationSlug(organizationId);

    await Promise.all([
      cache.delByPrefix(buildExternalProductsCachePrefix(organizationId)),
      orgSlug ? cache.del(buildPublicProductsCacheKey(orgSlug)) : Promise.resolve(0),
    ]);
  });
}

export async function invalidateCategoryCatalogCaches(organizationId: string) {
  if (!isCatalogCacheEnabled()) {
    return;
  }

  await runCatalogCacheTask("invalidate-category-catalog-caches", async () => {
    const orgSlug = await getOrganizationSlug(organizationId);

    await Promise.all([
      cache.delByPrefix(buildExternalProductsCachePrefix(organizationId)),
      cache.del(buildExternalCategoriesCacheKey(organizationId)),
      orgSlug ? cache.del(buildPublicProductsCacheKey(orgSlug)) : Promise.resolve(0),
    ]);
  });
}

export async function invalidateStockCatalogCaches(organizationId: string) {
  if (!isCatalogCacheEnabled()) {
    return;
  }

  await runCatalogCacheTask("invalidate-stock-catalog-caches", async () => {
    await cache.delByPrefix(buildExternalProductsCachePrefix(organizationId));
  });
}

export const catalogCacheTtls = {
  publicProducts: env.CACHE_PUBLIC_PRODUCTS_TTL_SECONDS,
  externalProducts: env.CACHE_EXTERNAL_PRODUCTS_TTL_SECONDS,
  externalCategories: env.CACHE_EXTERNAL_CATEGORIES_TTL_SECONDS,
};
