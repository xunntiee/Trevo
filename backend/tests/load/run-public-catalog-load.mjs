import fs from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";

const args = process.argv.slice(2);

function getArg(name) {
  const index = args.indexOf(name);
  if (index === -1) {
    return undefined;
  }

  return args[index + 1];
}

const mode = getArg("--mode") ?? "public";
const target = process.env.LOADTEST_TARGET ?? "http://127.0.0.1:4000";
const orgSlug = process.env.LOADTEST_PUBLIC_ORG_SLUG ?? "trevo-demo";
const reportDir = path.resolve("backend/tests/load/reports");
const endpoint = `${target}/api/public/${orgSlug}/products`;

const profiles = {
  smoke: {
    vus: 5,
    iterationsPerVu: 2,
  },
  public: {
    vus: 100,
    iterationsPerVu: 10,
  },
};

const profile = profiles[mode];

if (!profile) {
  console.error(`Unknown load test mode: ${mode}`);
  process.exit(1);
}

function percentile(sortedValues, p) {
  if (sortedValues.length === 0) {
    return 0;
  }

  const index = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((p / 100) * sortedValues.length) - 1)
  );
  return sortedValues[index];
}

function buildSummary(results, durationMs) {
  const durations = results
    .filter((result) => result.ok)
    .map((result) => result.durationMs)
    .sort((a, b) => a - b);

  const successCount = results.filter((result) => result.ok).length;
  const failureCount = results.length - successCount;
  const totalDuration = durations.reduce((sum, value) => sum + value, 0);

  return {
    totalRequests: results.length,
    successCount,
    failureCount,
    successRate: results.length === 0 ? 0 : Number((successCount / results.length).toFixed(4)),
    durationMs: Number(durationMs.toFixed(2)),
    requestsPerSecond:
      durationMs === 0 ? 0 : Number(((results.length / durationMs) * 1000).toFixed(2)),
    minMs: durations[0] ? Number(durations[0].toFixed(2)) : 0,
    avgMs: durations.length ? Number((totalDuration / durations.length).toFixed(2)) : 0,
    p50Ms: Number(percentile(durations, 50).toFixed(2)),
    p95Ms: Number(percentile(durations, 95).toFixed(2)),
    p99Ms: Number(percentile(durations, 99).toFixed(2)),
    maxMs: durations[durations.length - 1]
      ? Number(durations[durations.length - 1].toFixed(2))
      : 0,
  };
}

async function request(url) {
  const startedAt = performance.now();

  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
      },
    });
    await response.arrayBuffer();

    return {
      ok: response.ok,
      status: response.status,
      durationMs: performance.now() - startedAt,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      durationMs: performance.now() - startedAt,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

async function runPreflight() {
  const checks = [
    `${target}/health/live`,
    `${target}/health`,
    endpoint,
  ];

  const results = [];
  for (const url of checks) {
    const result = await request(url);
    results.push({
      url,
      ...result,
    });
  }

  return results;
}

async function runWorker(workerId, iterationsPerVu) {
  const results = [];

  for (let iteration = 0; iteration < iterationsPerVu; iteration += 1) {
    const result = await request(endpoint);
    results.push({
      workerId,
      iteration: iteration + 1,
      ...result,
    });
  }

  return results;
}

async function main() {
  await fs.mkdir(reportDir, { recursive: true });

  const preflight = await runPreflight();
  const failedPreflight = preflight.find((result) => !result.ok);

  if (failedPreflight) {
    console.error("Preflight failed:", failedPreflight);
    process.exit(1);
  }

  const startedAtIso = new Date().toISOString();
  const startedAt = performance.now();
  const batches = await Promise.all(
    Array.from({ length: profile.vus }, (_, index) => runWorker(index + 1, profile.iterationsPerVu))
  );
  const finishedAt = performance.now();

  const results = batches.flat();
  const summary = buildSummary(results, finishedAt - startedAt);
  const report = {
    scenario: "public-catalog",
    mode,
    target,
    orgSlug,
    startedAt: startedAtIso,
    config: profile,
    preflight,
    summary,
    sampleFailures: results.filter((result) => !result.ok).slice(0, 10),
  };

  const fileBase = `public-catalog-${mode}`;
  const jsonPath = path.join(reportDir, `${fileBase}.json`);
  await fs.writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

  console.log(JSON.stringify(report, null, 2));

  if (summary.failureCount > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
