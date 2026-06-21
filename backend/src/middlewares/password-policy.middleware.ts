import type { RequestHandler } from "express";
import { PASSWORD_MIN_LENGTH } from "../lib/auth";

/**
 * Enforces password length on better-auth sign-up & password-change endpoints
 * before the request reaches better-auth. Returns 400 if requirements are not met.
 *
 * Applied to:
 *   POST /api/auth/sign-up/email          (body.password)
 *   POST /api/auth/change-password        (body.newPassword)
 *   POST /api/auth/reset-password         (body.newPassword)
 *
 * Required: >= 12 chars.
 */

const PASSWORD_FIELD_BY_PATH: Record<string, string> = {
  "/sign-up/email": "password",
  "/change-password": "newPassword",
  "/reset-password": "newPassword",
};

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== "string") {
    return "Mat khau khong hop le";
  }

  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Mat khau phai co it nhat ${PASSWORD_MIN_LENGTH} ky tu`;
  }

  return null;
}

export const passwordPolicyMiddleware: RequestHandler = (req, res, next) => {
  if (req.method !== "POST") {
    return next();
  }

  const matchedField = Object.entries(PASSWORD_FIELD_BY_PATH).find(([suffix]) =>
    req.path.endsWith(suffix),
  );

  if (!matchedField) {
    return next();
  }

  const [, fieldName] = matchedField;
  const body = req.body as Record<string, unknown> | undefined;
  const password = body?.[fieldName];

  if (password === undefined || password === null) {
    return next();
  }

  const error = validatePasswordStrength(password as string);
  if (error) {
    res.status(400).json({
      success: false,
      error: {
        code: "WEAK_PASSWORD",
        message: error,
        requestId: req.requestId,
      },
    });
    return;
  }

  next();
};
