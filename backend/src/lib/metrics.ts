import type { RequestHandler } from "express";
import client from "prom-client";

const register = new client.Registry();

client.collectDefaultMetrics({
  prefix: "trevo_backend_",
  register,
});

const httpRequestsTotal = new client.Counter({
  name: "trevo_http_requests_total",
  help: "Total HTTP requests handled by the backend",
  labelNames: ["method", "route", "status_code"] as const,
  registers: [register],
});

const httpRequestDurationSeconds = new client.Histogram({
  name: "trevo_http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status_code"] as const,
  buckets: [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
  registers: [register],
});

const SKIPPED_PATHS = new Set(["/health", "/health/live", "/health/ready", "/ping", "/metrics"]);

function normalizeMetricsPath(pathname: string) {
  return pathname
    .replace(/\/[0-9]+(?=\/|$)/g, "/:id")
    .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}(?=\/|$)/gi, "/:id")
    .replace(/\/[A-Za-z0-9_-]{24,}(?=\/|$)/g, "/:id");
}

function resolveRouteLabel(req: Parameters<RequestHandler>[0]) {
  const rawPath = req.originalUrl.split("?")[0] || req.path || "/";

  if (SKIPPED_PATHS.has(rawPath)) {
    return null;
  }

  if (typeof req.route?.path === "string") {
    return `${req.baseUrl || ""}${req.route.path}` || rawPath;
  }

  return normalizeMetricsPath(rawPath);
}

export const metricsMiddleware: RequestHandler = (req, res, next) => {
  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    const route = resolveRouteLabel(req);
    if (!route) {
      return;
    }

    const durationSeconds = Number(process.hrtime.bigint() - startedAt) / 1_000_000_000;
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode),
    };

    httpRequestsTotal.inc(labels);
    httpRequestDurationSeconds.observe(labels, durationSeconds);
  });

  next();
};

/**
 * Counter cho việc refresh order_daily_metrics — fail âm thầm là rủi ro lớn
 * (dashboard hiện stale data, không ai biết). Expose qua Prometheus để alert.
 */
export const dailyMetricsRefreshCounter = new client.Counter({
  name: "trevo_daily_metrics_refresh_total",
  help: "Total daily metrics refresh attempts",
  labelNames: ["status"] as const,
  registers: [register],
});

export async function getPrometheusMetrics() {
  return register.metrics();
}

export const prometheusContentType = register.contentType;
