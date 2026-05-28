import type { RequestHandler } from "express";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { apiKeys } from "../db/schema";
import { hashApiKey, normalizeIp, parseCsvList } from "../lib/api-key";
import { asyncHandler } from "../lib/async-handler";
import { HttpError } from "../lib/http-error";
import { logger } from "../lib/logger";

function extractRawApiKey(headers: Record<string, string | string[] | undefined>) {
  const fromHeader = headers["x-api-key"];
  if (typeof fromHeader === "string" && fromHeader.trim()) {
    return fromHeader.trim();
  }

  const auth = headers.authorization;
  if (typeof auth === "string" && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice("bearer ".length).trim();
  }

  return null;
}

export const externalApiAuthMiddleware: RequestHandler = asyncHandler(async (req, _res, next) => {
  const rawKey = extractRawApiKey(req.headers);
  if (!rawKey) {
    throw new HttpError(401, "Missing API key. Use header x-api-key.");
  }

  const keyHash = hashApiKey(rawKey);
  const key = await db.query.apiKeys.findFirst({
    where: and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.revokedAt)),
    columns: {
      id: true,
      organizationId: true,
      createdBy: true,
      allowedIps: true,
      allowedOrigins: true,
      expiresAt: true,
    },
  });

  if (!key) {
    throw new HttpError(401, "Invalid API key");
  }

  if (key.expiresAt && new Date(key.expiresAt).getTime() < Date.now()) {
    throw new HttpError(401, "API key has expired");
  }

  const allowedIps = parseCsvList(key.allowedIps);
  if (allowedIps.length > 0) {
    const requestIp = normalizeIp(req.ip || "");
    if (!allowedIps.includes(requestIp)) {
      throw new HttpError(403, "IP is not allowed for this API key");
    }
  }

  const allowedOrigins = parseCsvList(key.allowedOrigins);
  if (allowedOrigins.length > 0) {
    const origin = req.header("origin");
    if (!origin || !allowedOrigins.includes(origin)) {
      throw new HttpError(403, "Origin is not allowed for this API key");
    }
  }

  req.organizationId = key.organizationId;
  req.userId = key.createdBy ?? undefined;
  req.apiKeyId = key.id;

  const touchedAt = new Date();
  void db
    .update(apiKeys)
    .set({
      lastUsedAt: touchedAt,
      updatedAt: touchedAt,
    })
    .where(eq(apiKeys.id, key.id))
    .catch((error: unknown) => {
      logger.error("Failed to update api_keys.last_used_at", {
        message: error instanceof Error ? error.message : String(error),
      });
    });

  next();
});
