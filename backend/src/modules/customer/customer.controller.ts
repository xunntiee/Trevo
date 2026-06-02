import type { RequestHandler } from "express";
import type { z } from "zod";
import { sendSuccess } from "../../lib/api-response";
import {
  createCustomerService,
  deleteCustomerService,
  getCustomerByIdService,
  listCustomersService,
  redeemCustomerLoyaltyService,
  updateCustomerService,
} from "./customer.service";
import {
  createCustomerBodySchema,
  listCustomersQuerySchema,
  redeemCustomerLoyaltyBodySchema,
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
    customerCode: body.customerCode ?? undefined,
    customerType: body.customerType,
    status: body.status,
    phone: body.phone ?? undefined,
    email: body.email ?? undefined,
    address: body.address ?? undefined,
    notes: body.notes ?? undefined,
    companyName: body.companyName ?? undefined,
    taxCode: body.taxCode ?? undefined,
    contactPerson: body.contactPerson ?? undefined,
    avatarUrl: body.avatarUrl ?? undefined,
    sourceChannel: body.sourceChannel ?? undefined,
    preferredPaymentMethod: body.preferredPaymentMethod ?? undefined,
    paymentTermsDays: body.paymentTermsDays ?? undefined,
    creditLimit: body.creditLimit ?? undefined,
    currentDebt: body.currentDebt ?? undefined,
  });

  sendSuccess(res, data, { statusCode: 201 });
};

export const updateCustomerController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof updateCustomerBodySchema>;
  const updates: {
    name?: string;
    customerCode?: string | null;
    customerType?: "retail" | "wholesale" | "distributor" | "company";
    status?: "active" | "blocked" | "archived";
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    notes?: string | null;
    companyName?: string | null;
    taxCode?: string | null;
    contactPerson?: string | null;
    avatarUrl?: string | null;
    sourceChannel?: string | null;
    preferredPaymentMethod?: string | null;
    paymentTermsDays?: number | null;
    creditLimit?: number | null;
    currentDebt?: number | null;
  } = {};

  if (body.name !== undefined) {
    updates.name = body.name;
  }
  if (body.customerCode !== undefined) {
    updates.customerCode = body.customerCode;
  }
  if (body.customerType !== undefined) {
    updates.customerType = body.customerType;
  }
  if (body.status !== undefined) {
    updates.status = body.status;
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
  if (body.companyName !== undefined) {
    updates.companyName = body.companyName;
  }
  if (body.taxCode !== undefined) {
    updates.taxCode = body.taxCode;
  }
  if (body.contactPerson !== undefined) {
    updates.contactPerson = body.contactPerson;
  }
  if (body.avatarUrl !== undefined) {
    updates.avatarUrl = body.avatarUrl;
  }
  if (body.sourceChannel !== undefined) {
    updates.sourceChannel = body.sourceChannel;
  }
  if (body.preferredPaymentMethod !== undefined) {
    updates.preferredPaymentMethod = body.preferredPaymentMethod;
  }
  if (body.paymentTermsDays !== undefined) {
    updates.paymentTermsDays = body.paymentTermsDays;
  }
  if (body.creditLimit !== undefined) {
    updates.creditLimit = body.creditLimit;
  }
  if (body.currentDebt !== undefined) {
    updates.currentDebt = body.currentDebt;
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

export const redeemCustomerLoyaltyController: RequestHandler = async (req, res) => {
  const body = req.body as z.infer<typeof redeemCustomerLoyaltyBodySchema>;
  const data = await redeemCustomerLoyaltyService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: req.params.id,
    points: body.points,
    note: body.note ?? null,
  });

  sendSuccess(res, data);
};
