import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { createClient, type RedisClientType } from "redis";
import { app } from "../../app";
import { env } from "../../config/env";
import { closeDb, db } from "../../db";
import { member, organization } from "../../db/schema";
import {
  buildExternalCategoriesCacheKey,
  buildExternalProductsCacheKey,
  buildPublicProductsCacheKey,
} from "../../lib/catalog-cache";
import { closeCacheConnection } from "../../lib/cache";
import { closeExternalRateLimitStore } from "../../lib/external-rate-limit-store";

type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

type AuthenticatedUser = {
  cookieHeader: string;
  userId: string;
};

type AuthenticatedMember = AuthenticatedUser & {
  organizationId: string;
  memberId: string;
  orgSlug: string;
};

async function main() {
  if (!env.REDIS_URL) {
    throw new Error("REDIS_URL is required to verify Redis cache");
  }

  const redis: RedisClientType = createClient({ url: env.REDIS_URL });
  await redis.connect();

  const server = app.listen(0);
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await clearCatalogKeys(redis);

    const ownerMembership = await createAuthenticatedOwner(baseUrl);
    const ownerHeaders = buildInternalApiHeaders(ownerMembership);

    const category = await request(baseUrl, "POST", "/api/v1/categories", {
      headers: ownerHeaders,
      body: {
        name: `Cache Category ${randomUUID()}`,
        description: "Redis cache verification category",
      },
    });

    const product = await request(baseUrl, "POST", "/api/v1/products", {
      headers: ownerHeaders,
      body: {
        name: `Cache Product ${randomUUID()}`,
        categoryId: category.id,
        salePrice: 120000,
        costPrice: 80000,
        currentSellingPrice: 120000,
        sku: `CACHE-${Date.now()}`,
        unit: "item",
        isPublic: true,
        isActive: true,
      },
    });

    const supplier = await request(baseUrl, "POST", "/api/v1/suppliers", {
      headers: ownerHeaders,
      body: {
        code: `CACHE-SUP-${Date.now()}`,
        name: `Cache Supplier ${randomUUID()}`,
        phone: "0900000088",
      },
    });

    const createdApiKey = await request(baseUrl, "POST", "/api/v1/api-keys", {
      headers: ownerHeaders,
      body: {
        name: `Cache Verify Key ${randomUUID()}`,
      },
    });

    const externalHeaders = {
      "x-api-key": createdApiKey.rawKey as string,
    };

    const publicProductsKey = buildPublicProductsCacheKey(ownerMembership.orgSlug);
    const externalCategoriesKey = buildExternalCategoriesCacheKey(
      ownerMembership.organizationId
    );
    const externalProductsKey = buildExternalProductsCacheKey(
      ownerMembership.organizationId,
      {
        page: 1,
        limit: 20,
      }
    );

    const publicProductsFirst = await request(
      baseUrl,
      "GET",
      `/api/public/${ownerMembership.orgSlug}/products`
    );
    assert.equal(publicProductsFirst.organization.slug, ownerMembership.orgSlug);
    assert.equal(await redis.exists(publicProductsKey), 1);

    const externalCategoriesFirst = await request(
      baseUrl,
      "GET",
      "/api/external/categories",
      {
        headers: externalHeaders,
      }
    );
    assert(
      externalCategoriesFirst.some((item: { id: string }) => item.id === category.id),
      "Expected created category in external categories"
    );
    assert.equal(await redis.exists(externalCategoriesKey), 1);

    const externalProductsFirst = await request(
      baseUrl,
      "GET",
      "/api/external/products?page=1&limit=20",
      {
        headers: externalHeaders,
      }
    );
    const createdProductFirst = externalProductsFirst.find(
      (item: { id: string }) => item.id === product.id
    );
    assert(createdProductFirst, "Expected created product in external products");
    assert.equal(createdProductFirst.currentStock, 0);
    assert.equal(await redis.exists(externalProductsKey), 1);

    const nextCategoryName = `Cache Category Updated ${randomUUID()}`;
    await request(baseUrl, "PATCH", `/api/v1/categories/${category.id}`, {
      headers: ownerHeaders,
      body: {
        name: nextCategoryName,
      },
    });

    await waitForMissingKey(redis, externalCategoriesKey);
    await waitForMissingKey(redis, publicProductsKey);

    const publicProductsAfterCategory = await request(
      baseUrl,
      "GET",
      `/api/public/${ownerMembership.orgSlug}/products`
    );
    const publicProductAfterCategory = publicProductsAfterCategory.products.find(
      (item: { id: string }) => item.id === product.id
    );
    assert(publicProductAfterCategory, "Expected product in public catalog after category update");
    assert.equal(publicProductAfterCategory.categoryName, nextCategoryName);

    const externalCategoriesAfterUpdate = await request(
      baseUrl,
      "GET",
      "/api/external/categories",
      {
        headers: externalHeaders,
      }
    );
    const updatedCategory = externalCategoriesAfterUpdate.find(
      (item: { id: string }) => item.id === category.id
    );
    assert(updatedCategory, "Expected updated category in external categories");
    assert.equal(updatedCategory.name, nextCategoryName);

    const nextProductName = `Cache Product Updated ${randomUUID()}`;
    await request(baseUrl, "PATCH", `/api/v1/products/${product.id}`, {
      headers: ownerHeaders,
      body: {
        name: nextProductName,
      },
    });

    await waitForMissingKey(redis, publicProductsKey);
    await waitForMissingKey(redis, externalProductsKey);

    const publicProductsAfterProduct = await request(
      baseUrl,
      "GET",
      `/api/public/${ownerMembership.orgSlug}/products`
    );
    const publicProductAfterUpdate = publicProductsAfterProduct.products.find(
      (item: { id: string }) => item.id === product.id
    );
    assert(publicProductAfterUpdate, "Expected product in public catalog after product update");
    assert.equal(publicProductAfterUpdate.name, nextProductName);

    const externalProductsAfterProduct = await request(
      baseUrl,
      "GET",
      "/api/external/products?page=1&limit=20",
      {
        headers: externalHeaders,
      }
    );
    const updatedProductAfterRename = externalProductsAfterProduct.find(
      (item: { id: string }) => item.id === product.id
    );
    assert(updatedProductAfterRename, "Expected product in external products after rename");
    assert.equal(updatedProductAfterRename.name, nextProductName);

    await request(baseUrl, "POST", "/api/v1/stocks/transactions", {
      headers: ownerHeaders,
      body: {
        productId: product.id,
        supplierId: supplier.id,
        type: "in",
        quantity: 7,
        notes: "Redis cache invalidation check",
      },
    });

    await waitForMissingKey(redis, externalProductsKey);

    const externalProductsAfterStock = await request(
      baseUrl,
      "GET",
      "/api/external/products?page=1&limit=20",
      {
        headers: externalHeaders,
      }
    );
    const stockedProduct = externalProductsAfterStock.find(
      (item: { id: string }) => item.id === product.id
    );
    assert(stockedProduct, "Expected product in external products after stock update");
    assert.equal(stockedProduct.currentStock, 7);

    await request(baseUrl, "GET", `/api/public/${ownerMembership.orgSlug}/products`);
    assert.equal(await redis.exists(publicProductsKey), 1);

    await closeDb();

    const publicProductsFromCache = await request(
      baseUrl,
      "GET",
      `/api/public/${ownerMembership.orgSlug}/products`
    );
    const cachedProduct = publicProductsFromCache.products.find(
      (item: { id: string }) => item.id === product.id
    );
    assert(cachedProduct, "Expected product from public cache after DB close");
    assert.equal(cachedProduct.name, nextProductName);

    console.log("Redis cache verification passed");
    console.log(`Public cache key: ${publicProductsKey}`);
    console.log(`External categories cache key: ${externalCategoriesKey}`);
    console.log(`External products cache key: ${externalProductsKey}`);
  } finally {
    server.close();
    await redis.quit();
    await closeExternalRateLimitStore();
    await closeCacheConnection();
    try {
      await closeDb();
    } catch {
      // Ignore repeated close attempts from the verification flow.
    }
  }
}

async function createAuthenticatedOwner(baseUrl: string): Promise<AuthenticatedMember> {
  const authUser = await signUpTestUser(baseUrl, "Cache Owner", `cache-owner-${randomUUID()}`);
  const organizationId = `cache-org-${randomUUID()}`;
  const memberId = `cache-owner-row-${randomUUID()}`;
  const orgSlug = `cache-org-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date();

  await db.insert(organization).values({
    id: organizationId,
    name: "Cache Test Organization",
    slug: orgSlug,
    logo: null,
    createdAt: now,
    metadata: null,
  });

  await db.insert(member).values({
    id: memberId,
    organizationId,
    userId: authUser.userId,
    role: "owner",
    createdAt: now,
  });

  return {
    ...authUser,
    organizationId,
    memberId,
    orgSlug,
  };
}

async function signUpTestUser(
  baseUrl: string,
  name: string,
  emailPrefix: string
): Promise<AuthenticatedUser> {
  const email = `${emailPrefix}@example.com`;
  const password = `Pass-${randomUUID()}-123`;
  const signUpResponse = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: env.APP_BASE_URL,
    },
    body: JSON.stringify({
      name,
      email,
      password,
    }),
  });

  const signUpBodyText = await signUpResponse.text();
  const signUpBody = signUpBodyText ? JSON.parse(signUpBodyText) : null;

  if (!signUpResponse.ok) {
    throw new Error(
      `Auth sign-up failed: ${signUpResponse.status} ${JSON.stringify(signUpBody)}`
    );
  }

  const cookieHeader = toCookieHeader(signUpResponse.headers);
  if (!cookieHeader) {
    throw new Error("Auth sign-up did not return a session cookie");
  }

  const sessionResponse = await fetch(`${baseUrl}/api/auth/get-session`, {
    method: "GET",
    headers: {
      Cookie: cookieHeader,
    },
  });

  const sessionBodyText = await sessionResponse.text();
  const sessionBody = sessionBodyText ? JSON.parse(sessionBodyText) : null;
  if (!sessionResponse.ok || !sessionBody?.user?.id) {
    throw new Error(
      `Auth session lookup failed: ${sessionResponse.status} ${JSON.stringify(sessionBody)}`
    );
  }

  return {
    cookieHeader,
    userId: sessionBody.user.id as string,
  };
}

function buildInternalApiHeaders(memberContext: AuthenticatedMember) {
  return {
    Cookie: memberContext.cookieHeader,
    "x-organization-id": memberContext.organizationId,
  };
}

async function request(
  baseUrl: string,
  method: HttpMethod,
  path: string,
  options?: {
    headers?: Record<string, string>;
    body?: unknown;
  }
) {
  const response = await requestRaw(baseUrl, method, path, options);
  if (!response.ok) {
    throw new Error(
      `${method} ${path} failed: ${response.status} ${JSON.stringify(response.data)}`
    );
  }
  return response.data;
}

async function requestRaw(
  baseUrl: string,
  method: HttpMethod,
  path: string,
  options?: {
    headers?: Record<string, string>;
    body?: unknown;
  }
) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    body:
      options?.body === undefined || method === "GET"
        ? undefined
        : JSON.stringify(options.body),
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  const normalizedData =
    data &&
    typeof data === "object" &&
    "success" in data &&
    "data" in data &&
    data.success === true
      ? data.data
      : data;

  return {
    ok: response.ok,
    status: response.status,
    data: normalizedData,
    headers: response.headers,
  };
}

function toCookieHeader(headers: Headers) {
  const setCookieHeaders =
    (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.() ?? [];

  if (setCookieHeaders.length === 0) {
    const singleHeader = headers.get("set-cookie");
    if (!singleHeader) {
      return "";
    }

    return singleHeader
      .split(/,(?=[^;]+=[^;]+)/)
      .map((cookie) => cookie.split(";")[0]?.trim())
      .filter((cookie): cookie is string => Boolean(cookie))
      .join("; ");
  }

  return setCookieHeaders
    .map((cookie) => cookie.split(";")[0]?.trim())
    .filter((cookie): cookie is string => Boolean(cookie))
    .join("; ");
}

async function clearCatalogKeys(redis: RedisClientType) {
  const keys = await redis.keys("catalog:v1:*");
  if (keys.length > 0) {
    await redis.del(keys);
  }
}

async function waitForMissingKey(
  redis: RedisClientType,
  key: string,
  timeoutMs = 5_000
) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if ((await redis.exists(key)) === 0) {
      return;
    }
    await wait(100);
  }

  throw new Error(`Timed out waiting for cache key to disappear: ${key}`);
}

async function wait(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

void main().catch((error) => {
  console.error("Redis cache verification failed");
  console.error(error);
  process.exit(1);
});
