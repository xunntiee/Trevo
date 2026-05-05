import type { RequestHandler } from "express";
import { HttpError } from "../../lib/http-error";
import {
  createApiKeyService,
  listApiKeysService,
  revokeApiKeyService,
} from "./api-key.service";

type CreateApiKeyBody = {
  name?: unknown;
  allowedIps?: unknown;
  allowedOrigins?: unknown;
  expiresAt?: unknown;
};

function toStringArray(value: unknown, fieldName: string) {
  if (value === undefined || value === null) {
    return undefined;
  }

  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new HttpError(400, `${fieldName} must be an array of strings`);
  }

  return value.map((item) => item.trim()).filter(Boolean);
}

export const listApiKeysController: RequestHandler = async (req, res) => {
  const data = await listApiKeysService(req.organizationId!, req.userId);
  res.json({ data });
};

export const createApiKeyController: RequestHandler = async (req, res) => {
  const body = req.body as CreateApiKeyBody;

  if (typeof body.name !== "string" || body.name.trim().length < 3) {
    throw new HttpError(400, "name must be at least 3 characters");
  }

  let expiresAt: Date | undefined;
  if (body.expiresAt !== undefined && body.expiresAt !== null) {
    if (typeof body.expiresAt !== "string") {
      throw new HttpError(400, "expiresAt must be an ISO date string");
    }
    const parsed = new Date(body.expiresAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new HttpError(400, "expiresAt is invalid");
    }
    expiresAt = parsed;
  }

  const data = await createApiKeyService({
    organizationId: req.organizationId!,
    userId: req.userId,
    name: body.name.trim(),
    allowedIps: toStringArray(body.allowedIps, "allowedIps"),
    allowedOrigins: toStringArray(body.allowedOrigins, "allowedOrigins"),
    expiresAt,
  });

  res.status(201).json({ data });
};

export const revokeApiKeyController: RequestHandler = async (req, res) => {
  const data = await revokeApiKeyService(req.organizationId!, req.userId, req.params.id);
  res.json(data);
};

