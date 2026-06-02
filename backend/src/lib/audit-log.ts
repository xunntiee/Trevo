import { randomUUID } from "node:crypto";
import { auditLogs } from "../db/schema";

type DbTransaction = {
  insert: (typeof import("../db").db)["insert"];
};

type AuditLogInput = {
  organizationId: string;
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: unknown;
  afterData?: unknown;
  createdAt?: Date;
};

export async function createAuditLogTx(
  tx: DbTransaction,
  input: AuditLogInput
) {
  const createdAt = input.createdAt ?? new Date();

  await tx.insert(auditLogs).values({
    id: randomUUID(),
    organizationId: input.organizationId,
    actorUserId: input.actorUserId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    beforeData: input.beforeData ?? null,
    afterData: input.afterData ?? null,
    createdAt,
  });
}

