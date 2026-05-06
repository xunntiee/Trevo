import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import {
  createApiKeyService,
  listApiKeysService,
  revokeApiKeyService,
} from "./api-key.service";
import { createApiKeyBodySchema } from "./api-key.validation";

export const listApiKeysController: RequestHandler = async (req, res) => {
  const data = await listApiKeysService(req.organizationId!, req.userId);
  sendSuccess(res, data);
};

export const createApiKeyController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createApiKeyBodySchema>;
  let expiresAt: Date | undefined;
  if (body.expiresAt) {
    const parsed = new Date(body.expiresAt);
    expiresAt = parsed;
  }

  const data = await createApiKeyService({
    organizationId: req.organizationId!,
    userId: req.userId,
    name: body.name,
    allowedIps: body.allowedIps,
    allowedOrigins: body.allowedOrigins,
    expiresAt,
  });

  sendSuccess(res, data, { statusCode: 201 });
};

export const revokeApiKeyController: RequestHandler = async (req, res) => {
  const data = await revokeApiKeyService(req.organizationId!, req.userId, req.params.id);
  sendSuccess(res, data);
};
