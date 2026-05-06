import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import {
  createCustomerService,
  deleteCustomerService,
  getCustomerByIdService,
  listCustomersService,
  updateCustomerService,
} from "./customer.service";
import {
  createCustomerBodySchema,
  listCustomersQuerySchema,
  updateCustomerBodySchema,
} from "./customer.validation";

export const listCustomersController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listCustomersQuerySchema>;

  const result = await listCustomersService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page: query.page,
    limit: query.limit,
    search: query.search,
  });

  sendSuccess(res, result.data, {
    meta: {
      pagination: result.pagination,
    },
  });
};

export const getCustomerByIdController: RequestHandler = async (req, res) => {
  const data = await getCustomerByIdService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  sendSuccess(res, data);
};

export const createCustomerController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createCustomerBodySchema>;

  const data = await createCustomerService({
    organizationId: req.organizationId!,
    userId: req.userId,
    name: body.name,
    phone: body.phone ?? undefined,
    email: body.email ?? undefined,
    address: body.address ?? undefined,
    notes: body.notes ?? undefined,
  });

  sendSuccess(res, data, { statusCode: 201 });
};

export const updateCustomerController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof updateCustomerBodySchema>;
  const updates: {
    name?: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    notes?: string | null;
  } = {};

  if (body.name !== undefined) {
    updates.name = body.name;
  }
  if (body.phone !== undefined) {
    updates.phone = body.phone;
  }
  if (body.email !== undefined) {
    updates.email = body.email;
  }
  if (body.address !== undefined) {
    updates.address = body.address;
  }
  if (body.notes !== undefined) {
    updates.notes = body.notes;
  }

  const data = await updateCustomerService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: req.params.id,
    ...updates,
  });

  sendSuccess(res, data);
};

export const deleteCustomerController: RequestHandler = async (req, res) => {
  const data = await deleteCustomerService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  sendSuccess(res, data);
};
