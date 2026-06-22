import { existsSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

const envCandidates = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "backend/.env"),
  path.resolve(__dirname, "../../.env"),
  path.resolve(__dirname, "../../../.env"),
];

for (const candidate of envCandidates) {
  if (existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false, quiet: true });
  }
}

function splitCsv(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

const defaultLocalBackendPort = Number(process.env.BACKEND_PORT ?? "14000");
const defaultLocalFrontendPort = Number(process.env.FRONTEND_PORT ?? "17617");
const defaultLocalAppBaseUrl = `http://localhost:${defaultLocalBackendPort}`;
const defaultLocalFrontendBaseUrl = `http://127.0.0.1:${defaultLocalFrontendPort}`;
const defaultAiProvider = process.env.GEMINI_API_KEY ? "gemini" : "rule_based";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .optional()
    .default("development"),
  PORT: z.coerce.number().int().positive().default(defaultLocalBackendPort),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_BASE_URL: z.string().url().default(defaultLocalAppBaseUrl),
  BETTER_AUTH_SECRET: z.string().optional(),
  CORS_ORIGINS: z
    .string()
    .default(
      "http://localhost:5100,http://127.0.0.1:5100,http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:5175,http://127.0.0.1:5175,http://localhost:6517,http://127.0.0.1:6517,http://localhost:5517,http://127.0.0.1:5517"
      + ",http://localhost:7617,http://127.0.0.1:7617"
      + ",http://localhost:17617,http://127.0.0.1:17617"
    ),
  TRUSTED_ORIGINS: z
    .string()
    .default(
      "http://localhost:5100,http://127.0.0.1:5100,http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:5175,http://127.0.0.1:5175,http://localhost:6517,http://127.0.0.1:6517,http://localhost:5517,http://127.0.0.1:5517"
      + ",http://localhost:7617,http://127.0.0.1:7617"
      + ",http://localhost:17617,http://127.0.0.1:17617"
    ),
  PUBLIC_PAYMENT_SECRET: z.string().min(1, "PUBLIC_PAYMENT_SECRET is required"),
  PUBLIC_ORDER_TIMEOUT_MINUTES: z.coerce.number().int().positive().default(15),
  PUBLIC_ORDER_CLEANUP_INTERVAL_SECONDS: z.coerce.number().int().nonnegative().default(60),
  EXTERNAL_API_RATE_LIMIT: z.coerce.number().int().positive().default(120),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).optional(),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AUTH_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  REDIS_URL: z.preprocess((val) => (val === "" ? undefined : val), z.string().url().optional()),
  CACHE_PUBLIC_PRODUCTS_TTL_SECONDS: z.coerce.number().int().positive().default(120),
  CACHE_EXTERNAL_PRODUCTS_TTL_SECONDS: z.coerce.number().int().positive().default(60),
  CACHE_EXTERNAL_CATEGORIES_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  SENTRY_DSN: z.preprocess((val) => (val === "" ? undefined : val), z.string().url().optional()),
  SENTRY_ENVIRONMENT: z.string().optional(),
  SENTRY_RELEASE: z.string().optional(),
  SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0),
  SEPAY_BANK_CODE: z.preprocess((val) => (val === "" ? undefined : val), z.string().trim().optional()),
  SEPAY_BANK_ACCOUNT: z.preprocess((val) => (val === "" ? undefined : val), z.string().trim().optional()),
  SEPAY_ACCOUNT_NAME: z.preprocess((val) => (val === "" ? undefined : val), z.string().trim().optional()),
  SEPAY_QR_TEMPLATE: z.preprocess((val) => (val === "" ? undefined : val), z.string().trim().default("compact")),
  SEPAY_WEBHOOK_API_KEY: z.preprocess((val) => (val === "" ? undefined : val), z.string().trim().optional()),

  // SMTP configuration — leave empty to use console transport (logs emails to stdout)
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_SECURE: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  EMAIL_FROM: z.string().default("Trevo <no-reply@trevo.local>"),
  // Optional override for the local Mailpit web UI URL (used in startup log only).
  MAILPIT_UI_URL: z.preprocess((val) => (val === "" ? undefined : val), z.string().url().optional()),

  // File upload
  UPLOAD_DIR: z.string().default("uploads"),
  UPLOAD_MAX_SIZE_MB: z.coerce.number().int().positive().default(5),
  UPLOAD_PUBLIC_BASE_URL: z.string().optional(),

  // Frontend URL for building links in emails
  FRONTEND_BASE_URL: z.string().url().default(defaultLocalFrontendBaseUrl),
  AI_PROVIDER: z.enum(["rule_based", "gemini"]).default(defaultAiProvider),
  GEMINI_API_KEY: z.preprocess((val) => (val === "" ? undefined : val), z.string().optional()),
  GEMINI_MODEL: z.string().default("gemini-2.5-flash-lite"),
  AI_MAX_HISTORY_MESSAGES: z.coerce.number().int().positive().default(10),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().default(700),
  AI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.2),
  LOYALTY_ENABLED: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .default(false),

  // Timezone dùng cho mọi day-bucket aggregation (dashboard, daily metrics).
  // Postgres server thường ở UTC; user VN ở UTC+7. Nếu không set TZ explicit,
  // đơn lúc 6:59 sáng VN sẽ bị tính sang ngày trước trong UTC → báo cáo lệch.
  BUSINESS_TIMEZONE: z.string().default("Asia/Ho_Chi_Minh"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  throw new Error(
    `Invalid environment configuration: ${JSON.stringify(parsedEnv.error.flatten().fieldErrors)}`
  );
}

const rawEnv = parsedEnv.data;

export const env = {
  ...rawEnv,
  corsOrigins: splitCsv(rawEnv.CORS_ORIGINS),
  trustedOrigins: splitCsv(rawEnv.TRUSTED_ORIGINS),
};
