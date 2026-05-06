import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "../../db";
import { apiKeys } from "../../db/schema";
import { generateApiKey, hashApiKey } from "../../lib/api-key";
import { resolveAccess } from "../../lib/access-control";
import { createAuditLogTx } from "../../lib/audit-log";
import { HttpError } from "../../lib/http-error";

type CreateApiKeyInput = {
  organizationId: string;
  userId?: string;
  name: string;
  allowedIps?: string[];
  allowedOrigins?: string[];
  expiresAt?: Date;
};

function serializeList(values?: string[]) {
  if (!values || values.length === 0) {
    return null;
  }
  return values.map((value) => value.trim()).filter(Boolean).join(",");
}

export async function createApiKeyService(input: CreateApiKeyInput) {
  const { organizationId, userId, name, allowedIps, allowedOrigins, expiresAt } = input;
  const access = await resolveAccess(organizationId, userId, "apiKey", "create");
  const { rawKey, keyPrefix } = generateApiKey();
  const keyHash = hashApiKey(rawKey);
  const now = new Date();

  const [created] = await db
    .insert(apiKeys)
    .values({
      id: randomUUID(),
      organizationId,
      name,
      keyHash,
      keyPrefix,
      createdBy: access.userId,
      allowedIps: serializeList(allowedIps),
      allowedOrigins: serializeList(allowedOrigins),
      expiresAt: expiresAt ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning({
      id: apiKeys.id,
      name: apiKeys.name,
      keyPrefix: apiKeys.keyPrefix,
      expiresAt: apiKeys.expiresAt,
      createdAt: apiKeys.createdAt,
      allowedIps: apiKeys.allowedIps,
      allowedOrigins: apiKeys.allowedOrigins,
    });

  return {
    ...created,
    rawKey,
  };
}

export async function listApiKeysService(organizationId: string, userId: string | undefined) {
  await resolveAccess(organizationId, userId, "apiKey", "view");

  return db.query.apiKeys.findMany({
    where: and(eq(apiKeys.organizationId, organizationId), isNull(apiKeys.revokedAt)),
    columns: {
      id: true,
      name: true,
      keyPrefix: true,
      allowedIps: true,
      allowedOrigins: true,
      expiresAt: true,
      lastUsedAt: true,
      createdAt: true,
    },
    orderBy: [desc(apiKeys.createdAt)],
  });
}

export async function revokeApiKeyService(
  organizationId: string,
  userId: string | undefined,
  id: string
) {
  const access = await resolveAccess(organizationId, userId, "apiKey", "update");

  const existing = await db.query.apiKeys.findFirst({
    where: and(
      eq(apiKeys.id, id),
      eq(apiKeys.organizationId, organizationId),
      isNull(apiKeys.revokedAt)
    ),
    columns: { id: true },
  });

  if (!existing) {
    throw new HttpError(404, "API key not found or already revoked");
  }

  const updatedAt = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(apiKeys)
      .set({
        revokedAt: updatedAt,
        updatedAt,
      })
      .where(eq(apiKeys.id, id));

    await createAuditLogTx(tx, {
      organizationId,
      actorUserId: access.userId,
      action: "api_key.revoked",
      entityType: "api_key",
      entityId: id,
      beforeData: {
        revokedAt: null,
      },
      afterData: {
        revokedAt: updatedAt.toISOString(),
      },
      createdAt: updatedAt,
    });
  });

  return { revoked: true };
}
