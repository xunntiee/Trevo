import winston from "winston";

/**
 * Structured logger for Trevo backend.
 *
 * - Production: JSON format, level >= info, no stack traces in output
 * - Development: Pretty console format with colors, level >= debug
 *
 * Usage:
 *   logger.info("Order created", { orderId, organizationId });
 *   logger.error("DB query failed", { code, requestId });
 *
 * NEVER log full Error objects or sensitive data (passwords, secrets, tokens).
 * Use err?.message and err?.code only.
 */

const isProduction = process.env.NODE_ENV === "production";
const logLevel = process.env.LOG_LEVEL || (isProduction ? "info" : "debug");

const productionFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: false }),
  winston.format.json(),
);

const developmentFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: "HH:mm:ss.SSS" }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaString = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : "";
    return `${timestamp} ${level} ${message}${metaString}`;
  }),
);

export const logger = winston.createLogger({
  level: logLevel,
  format: isProduction ? productionFormat : developmentFormat,
  defaultMeta: { service: "trevo-backend" },
  transports: [new winston.transports.Console()],
});

/**
 * Redact sensitive fields from an object before logging.
 * Returns a shallow copy with redacted fields replaced by "[REDACTED]".
 */
export function redact<T extends Record<string, unknown>>(
  obj: T,
  fields: string[] = ["password", "token", "secret", "apiKey", "authorization", "cookie"],
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...obj };
  for (const key of Object.keys(result)) {
    if (fields.some((f) => key.toLowerCase().includes(f.toLowerCase()))) {
      result[key] = "[REDACTED]";
    }
  }
  return result;
}
