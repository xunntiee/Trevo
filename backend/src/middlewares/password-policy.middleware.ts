import type { RequestHandler } from "express";
import { PASSWORD_MIN_LENGTH } from "../lib/auth";

/**
 * Enforces password complexity on better-auth sign-up & password-change endpoints
 * before the request reaches better-auth. Returns 400 if requirements are not met.
 *
 * Applied to:
 *   POST /api/auth/sign-up/email          (body.password)
 *   POST /api/auth/change-password        (body.newPassword)
 *   POST /api/auth/reset-password         (body.newPassword)
 *
 * Required: >= 12 chars, 1 lowercase, 1 uppercase, 1 digit, 1 special char.
 */

const PASSWORD_FIELD_BY_PATH: Record<string, string> = {
  "/sign-up/email": "password",
  "/change-password": "newPassword",
  "/reset-password": "newPassword",
};

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== "string") {
    return "Mật khẩu không hợp lệ";
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Mật khẩu phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự`;
  }
  if (!/[a-z]/.test(password)) {
    return "Mật khẩu phải có ít nhất 1 chữ thường";
  }
  if (!/[A-Z]/.test(password)) {
    return "Mật khẩu phải có ít nhất 1 chữ hoa";
  }
  if (!/[0-9]/.test(password)) {
    return "Mật khẩu phải có ít nhất 1 chữ số";
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Mật khẩu phải có ít nhất 1 ký tự đặc biệt";
  }
  return null;
}

export const passwordPolicyMiddleware: RequestHandler = (req, res, next) => {
  if (req.method !== "POST") {
    return next();
  }

  // req.path is mounted-relative. For /api/auth/sign-up/email when mounted at
  // /api/auth, it equals /sign-up/email. We match by suffix to stay robust.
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
    // Let better-auth handle missing-field errors.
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
