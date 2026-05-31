import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import {
  createSupplierService,
  deleteSupplierService,
  getSupplierByIdService,
  listSuppliersService,
  updateSupplierService,
} from "./supplier.service";
import {
  createSupplierBodySchema,
  listSuppliersQuerySchema,
  updateSupplierBodySchema,
} from "./supplier.validation";

export const listSuppliersController: RequestHandler = async (req, res) => {
  const query = req.query as z.infer<typeof listSuppliersQuerySchema>;
  const data = await listSuppliersService({
    organizationId: req.organizationId!,
    userId: req.userId,
    search: query.search,
  });
  sendSuccess(res, data);
};

export const getSupplierByIdController: RequestHandler = async (req, res) => {
  const data = await getSupplierByIdService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  sendSuccess(res, data);
};

export const createSupplierController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof createSupplierBodySchema>;
  const data = await createSupplierService({
    organizationId: req.organizationId!,
    userId: req.userId,
    code: body.code ?? undefined,
    name: body.name,
    contactPerson: body.contactPerson ?? undefined,
    phone: body.phone ?? undefined,
    email: body.email ?? undefined,
    address: body.address ?? undefined,
    notes: body.notes ?? undefined,
  });
  sendSuccess(res, data, { statusCode: 201 });
};

export const updateSupplierController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof updateSupplierBodySchema>;
  const updates: {
    code?: string | null;
    name?: string;
    contactPerson?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    notes?: string | null;
  } = {};

  if (body.code !== undefined) {
    updates.code = body.code;
  }
  if (body.name !== undefined) {
    updates.name = body.name;
  }
  if (body.contactPerson !== undefined) {
    updates.contactPerson = body.contactPerson;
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

  const data = await updateSupplierService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: req.params.id,
    ...updates,
  });
  sendSuccess(res, data);
};

export const deleteSupplierController: RequestHandler = async (req, res) => {
  const data = await deleteSupplierService(req.organizationId!, req.userId, req.params.id);
  sendSuccess(res, data);
};
