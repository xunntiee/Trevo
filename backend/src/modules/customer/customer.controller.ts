import type { RequestHandler } from "express";
import { HttpError } from "../../lib/http-error";
import {
  createCustomerService,
  deleteCustomerService,
  getCustomerByIdService,
  listCustomersService,
  updateCustomerService,
} from "./customer.service";

type CustomerBody = {
  name?: unknown;
  phone?: unknown;
  email?: unknown;
  address?: unknown;
  notes?: unknown;
};

function optionalString(value: unknown, field: string) {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  if (typeof value !== "string") {
    throw new HttpError(400, `${field} must be a string`);
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export const listCustomersController: RequestHandler = async (req, res) => {
  const page =
    typeof req.query.page === "string" ? Number.parseInt(req.query.page, 10) : 1;
  const limit =
    typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 20;
  const search = typeof req.query.search === "string" ? req.query.search : undefined;

  const result = await listCustomersService({
    organizationId: req.organizationId!,
    userId: req.userId,
    page,
    limit,
    search,
  });

  res.json(result);
};

export const getCustomerByIdController: RequestHandler = async (req, res) => {
  const data = await getCustomerByIdService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  res.json({ data });
};

export const createCustomerController: RequestHandler = async (req, res) => {
  const body = req.body as CustomerBody;
  if (!body.name || typeof body.name !== "string" || body.name.trim().length < 2) {
    throw new HttpError(400, "name must be at least 2 characters");
  }

  const data = await createCustomerService({
    organizationId: req.organizationId!,
    userId: req.userId,
    name: body.name.trim(),
    phone: (optionalString(body.phone, "phone") || undefined) ?? undefined,
    email: (optionalString(body.email, "email") || undefined) ?? undefined,
    address: (optionalString(body.address, "address") || undefined) ?? undefined,
    notes: (optionalString(body.notes, "notes") || undefined) ?? undefined,
  });

  res.status(201).json({ data });
};

export const updateCustomerController: RequestHandler = async (req, res) => {
  const body = req.body as CustomerBody;
  const updates: {
    name?: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    notes?: string | null;
  } = {};

  if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim().length < 2) {
      throw new HttpError(400, "name must be at least 2 characters");
    }
    updates.name = body.name.trim();
  }
  if (body.phone !== undefined) {
    updates.phone = optionalString(body.phone, "phone");
  }
  if (body.email !== undefined) {
    updates.email = optionalString(body.email, "email");
  }
  if (body.address !== undefined) {
    updates.address = optionalString(body.address, "address");
  }
  if (body.notes !== undefined) {
    updates.notes = optionalString(body.notes, "notes");
  }

  const data = await updateCustomerService({
    organizationId: req.organizationId!,
    userId: req.userId,
    id: req.params.id,
    ...updates,
  });

  res.json({ data });
};

export const deleteCustomerController: RequestHandler = async (req, res) => {
  const data = await deleteCustomerService(
    req.organizationId!,
    req.userId,
    req.params.id
  );
  res.json(data);
};
