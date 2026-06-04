import { z } from "zod";

/**
 * Validator cho số điện thoại Việt Nam.
 *
 * Chấp nhận:
 *   - 0XXXXXXXXX hoặc 0XXXXXXXX (10 hoặc 9 chữ số bắt đầu bằng 0)
 *   - +84XXXXXXXXX (international format)
 *   - Có thể có spaces, dashes, dots — đều bị strip trước khi check
 *
 * Trả về số đã normalize (digits only, có thể bắt đầu bằng 0 hoặc +84).
 * Reject "abc", emoji, hoặc số quá ngắn/dài.
 */
export const vnPhoneSchema = z
  .string()
  .trim()
  .min(1, "Số điện thoại không được để trống.")
  .transform((value, ctx) => {
    const normalized = value.replace(/[\s.\-()]/g, "");
    const isValid = /^(0\d{8,10}|\+84\d{8,10})$/.test(normalized);
    if (!isValid) {
      ctx.addIssue({
        code: "custom",
        message: "Số điện thoại không hợp lệ (mong đợi định dạng 0XXXXXXXXX hoặc +84XXXXXXXXX).",
      });
      return z.NEVER;
    }
    return normalized;
  });

/**
 * Optional + nullable version của vnPhoneSchema cho fields cho phép bỏ trống.
 */
export const optionalVnPhoneSchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value, ctx) => {
    if (value === undefined || value === null || value === "") return null;
    const normalized = value.replace(/[\s.\-()]/g, "");
    const isValid = /^(0\d{8,10}|\+84\d{8,10})$/.test(normalized);
    if (!isValid) {
      ctx.addIssue({
        code: "custom",
        message: "Số điện thoại không hợp lệ (mong đợi định dạng 0XXXXXXXXX hoặc +84XXXXXXXXX).",
      });
      return z.NEVER;
    }
    return normalized;
  });
