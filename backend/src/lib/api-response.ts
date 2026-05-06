import type { Response } from "express";

type SuccessOptions = {
  statusCode?: number;
  meta?: unknown;
};

export function sendSuccess<T>(
  res: Response,
  data: T,
  options?: SuccessOptions
) {
  const payload: {
    success: true;
    data: T;
    meta?: unknown;
  } = {
    success: true,
    data,
  };

  if (options?.meta !== undefined) {
    payload.meta = options.meta;
  }

  return res.status(options?.statusCode ?? 200).json(payload);
}

