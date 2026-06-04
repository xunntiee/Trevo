import cors from "cors";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "node:path";
import swaggerUi from "swagger-ui-express";
import { sql } from "drizzle-orm";
import { env } from "./config/env";
import { db } from "./db";
import { authHandler } from "./controllers/auth.controller";
import { openApiDocument } from "./docs/openapi";
import { getPrometheusMetrics, metricsMiddleware, prometheusContentType } from "./lib/metrics";
import { externalApiAuthMiddleware } from "./middlewares/external-api-auth.middleware";
import { externalRateLimitMiddleware } from "./middlewares/external-rate-limit.middleware";
import { errorMiddleware } from "./middlewares/error.middleware";
import { notFoundMiddleware } from "./middlewares/not-found.middleware";
import { passwordPolicyMiddleware } from "./middlewares/password-policy.middleware";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { requestLoggerMiddleware } from "./middlewares/request-logger.middleware";
import externalRouter from "./modules/external/external.route";
import publicOrderRouter from "./modules/public-order/public-order.route";
import v1Router from "./routes/v1.router";

export const app = express();

// --- Security headers ---
app.use(
  helmet({
    // Allow embedding our own invoice/print pages but block external iframes
    frameguard: { action: "sameorigin" },
    // CSP is configured separately so the frontend's API requests stay allowed.
    contentSecurityPolicy: false,
    // Cross-origin policies — relax COEP/CORP so frontend on a different port can call us
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

// --- Request tracing & logging ---
app.use(requestIdMiddleware);
app.use(requestLoggerMiddleware);
app.use(metricsMiddleware);

// --- CORS ---
app.use(
  cors({
    origin: env.corsOrigins,
    credentials: true,
    maxAge: 3600,
  }),
);

// --- Body parsing ---
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ limit: "100kb", extended: false }));

// --- Static file serving for uploads ---
app.use(
  "/uploads",
  express.static(path.resolve(process.cwd(), env.UPLOAD_DIR), {
    maxAge: "7d",
    fallthrough: false,
  }),
);

// --- Health endpoints (BEFORE auth/rate-limit so probes always succeed) ---
app.get("/ping", (_req, res) => {
  res.json({ message: "pong", time: new Date().toISOString() });
});

// Kubernetes/Docker liveness — no DB check, returns OK if process is up.
app.get("/health/live", (_req, res) => {
  res.json({ status: "alive", uptime: process.uptime() });
});

// Kubernetes/Docker readiness — verifies DB connectivity.
app.get("/health/ready", async (_req, res) => {
  try {
    await db.execute(sql`SELECT 1`);
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "not_ready", reason: "database_unavailable" });
  }
});

// Combined health for monitoring dashboards.
app.get("/health", async (_req, res) => {
  try {
    await db.execute(sql`SELECT 1`);
    res.json({
      status: "healthy",
      uptime: process.uptime(),
      time: new Date().toISOString(),
      service: "trevo-backend",
    });
  } catch (error) {
    res.status(503).json({
      status: "unhealthy",
      reason: error instanceof Error ? error.message : "unknown",
    });
  }
});

// Prometheus scrape target for backend observability.
app.get("/metrics", async (_req, res, next) => {
  try {
    res.setHeader("Content-Type", prometheusContentType);
    res.send(await getPrometheusMetrics());
  } catch (error) {
    next(error);
  }
});

// OpenAPI spec + Swagger UI for faster manual QA and 3rd-party integration work.
app.get("/docs/openapi.json", (_req, res) => {
  res.json(openApiDocument);
});
app.use(
  "/docs",
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    customSiteTitle: "Trevo API Docs",
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
    },
  }),
);

// --- Auth rate limiting + password policy ---
const authLimiter = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
  max: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Successful logins don't count toward the limit
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau ít phút.",
    },
  },
});

app.use("/api/auth", authLimiter, passwordPolicyMiddleware);
app.all("/api/auth/organization/create-invitation", (req, res) => {
  // Backward-compatible alias for older Better Auth organization clients.
  req.url = "/organization/invite-member";
  return authHandler(req, res);
});
app.all("/api/auth/*", (req, res) => authHandler(req, res));

// --- Application routes ---
app.use("/api/public", publicOrderRouter);
app.use(
  "/api/external",
  externalApiAuthMiddleware,
  externalRateLimitMiddleware,
  externalRouter,
);
app.use("/api/v1", v1Router);

// --- Error handlers ---
app.use(notFoundMiddleware);
app.use(errorMiddleware);
