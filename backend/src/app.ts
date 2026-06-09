import cors from "cors";
import express from "express";
import helmet from "helmet";
import path from "node:path";
import swaggerUi from "swagger-ui-express";
import { sql } from "drizzle-orm";
import { env } from "./config/env";
import { authHandler } from "./controllers/auth.controller";
import { db } from "./db";
import { openApiDocument } from "./docs/openapi";
import { getBackgroundWorkerHealth } from "./jobs/worker";
import { isCacheEnabled, pingCacheConnection } from "./lib/cache";
import {
  getPrometheusMetrics,
  metricsMiddleware,
  prometheusContentType,
} from "./lib/metrics";
import { normalizeOrigin } from "./lib/organization-metadata";
import { isOriginAllowedForPublicStorefront } from "./lib/public-storefront-origin";
import { authRateLimitMiddleware } from "./middlewares/auth-rate-limit.middleware";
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

const HEALTHCHECK_TIMEOUT_MS = 2_000;
const staticCorsOrigins = new Set(env.corsOrigins.map((value) => normalizeOrigin(value)).filter(Boolean));

async function withHealthTimeout<T>(label: string, run: () => Promise<T>) {
  return Promise.race([
    run(),
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(`${label}_timeout`)), HEALTHCHECK_TIMEOUT_MS);
    }),
  ]);
}

async function getDependencyHealth() {
  const components = {
    database: {
      configured: true,
      status: "down" as "up" | "down",
      reason: undefined as string | undefined,
    },
    redis: {
      configured: isCacheEnabled(),
      status: "up" as "up" | "down",
      reason: isCacheEnabled() ? undefined : "redis_not_configured",
    },
    worker: {
      configured: env.REDIS_URL !== undefined,
      status: "up" as "up" | "down",
      reason: env.REDIS_URL ? undefined : "worker_not_configured",
      lastHeartbeatAt: null as string | null,
    },
  };

  const databaseHealth = withHealthTimeout("database", () => db.execute(sql`SELECT 1`))
    .then(() => {
      components.database.status = "up";
    })
    .catch((error) => {
      components.database.status = "down";
      components.database.reason =
        error instanceof Error ? error.message : "database_unavailable";
    });

  const redisHealth = components.redis.configured
    ? withHealthTimeout("redis", () => pingCacheConnection())
        .then((redisState) => {
          components.redis.status = redisState.reachable ? "up" : "down";
          components.redis.reason = redisState.message;
        })
        .catch((error) => {
          components.redis.status = "down";
          components.redis.reason =
            error instanceof Error ? error.message : "redis_unavailable";
        })
    : Promise.resolve();

  await Promise.all([databaseHealth, redisHealth]);

  if (components.worker.configured) {
    const workerHealth = getBackgroundWorkerHealth();
    components.worker.status = workerHealth.healthy ? "up" : "down";
    components.worker.reason = workerHealth.reason;
    components.worker.lastHeartbeatAt = workerHealth.lastHeartbeatAt;
  }

  return {
    ready:
      components.database.status === "up"
      && (!components.redis.configured || components.redis.status === "up")
      && (!components.worker.configured || components.worker.status === "up"),
    components,
  };
}

function resolveHealthFailureReason(components: Awaited<ReturnType<typeof getDependencyHealth>>["components"]) {
  if (components.database.status !== "up") {
    return "database_unavailable";
  }
  if (components.redis.configured && components.redis.status !== "up") {
    return "redis_unavailable";
  }
  if (components.worker.configured && components.worker.status !== "up") {
    return "worker_unavailable";
  }
  return "unknown";
}

app.use(
  helmet({
    frameguard: { action: "sameorigin" },
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

app.use(requestIdMiddleware);
app.use(requestLoggerMiddleware);
app.use(metricsMiddleware);

app.use(
  cors((req, callback) => {
    const requestOrigin = req.header("origin");
    if (!requestOrigin) {
      callback(null, { origin: false, credentials: true, maxAge: 3600 });
      return;
    }

    const normalizedOrigin = normalizeOrigin(requestOrigin);
    if (normalizedOrigin && staticCorsOrigins.has(normalizedOrigin)) {
      callback(null, { origin: requestOrigin, credentials: true, maxAge: 3600 });
      return;
    }

    if (!req.path.startsWith("/api/public/")) {
      callback(null, { origin: false, credentials: true, maxAge: 3600 });
      return;
    }

    void isOriginAllowedForPublicStorefront(req.path, requestOrigin)
      .then((allowed) => {
        callback(null, {
          origin: allowed ? requestOrigin : false,
          credentials: true,
          maxAge: 3600,
        });
      })
      .catch((error) => callback(error as Error));
  }),
);

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ limit: "100kb", extended: false }));

app.use(
  "/uploads",
  express.static(path.resolve(process.cwd(), env.UPLOAD_DIR), {
    maxAge: "7d",
    fallthrough: false,
  }),
);

app.get("/ping", (_req, res) => {
  res.json({ message: "pong", time: new Date().toISOString() });
});

app.get("/health/live", (_req, res) => {
  res.json({ status: "alive", uptime: process.uptime() });
});

app.get("/health/ready", async (_req, res) => {
  const { ready, components } = await getDependencyHealth();
  if (ready) {
    res.json({ status: "ready", components });
    return;
  }

  res.status(503).json({
    status: "not_ready",
    reason: resolveHealthFailureReason(components),
    components,
  });
});

app.get("/health", async (_req, res) => {
  const { ready, components } = await getDependencyHealth();
  if (ready) {
    res.json({
      status: "healthy",
      uptime: process.uptime(),
      time: new Date().toISOString(),
      service: "trevo-backend",
      components,
    });
    return;
  }

  res.status(503).json({
    status: "unhealthy",
    reason: resolveHealthFailureReason(components),
    components,
  });
});

app.get("/metrics", async (_req, res, next) => {
  try {
    res.setHeader("Content-Type", prometheusContentType);
    res.send(await getPrometheusMetrics());
  } catch (error) {
    next(error);
  }
});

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

app.use("/api/auth", authRateLimitMiddleware, passwordPolicyMiddleware);
app.all("/api/auth/organization/create-invitation", (req, res) => {
  req.url = "/organization/invite-member";
  return authHandler(req, res);
});
app.all("/api/auth/*", (req, res) => authHandler(req, res));

app.use("/api/public", publicOrderRouter);
app.use(
  "/api/external",
  externalApiAuthMiddleware,
  externalRateLimitMiddleware,
  externalRouter,
);
app.use("/api/v1", v1Router);

app.use(notFoundMiddleware);
app.use(errorMiddleware);
