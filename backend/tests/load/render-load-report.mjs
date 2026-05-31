import fs from "node:fs/promises";
import path from "node:path";

const reportDir = path.resolve("backend/tests/load/reports");
const jsonPath = path.join(reportDir, "public-catalog-public.json");
const htmlPath = path.join(reportDir, "public-catalog-public.html");

function renderMetricRow(label, value) {
  return `<tr><th>${label}</th><td>${value}</td></tr>`;
}

async function main() {
  const raw = await fs.readFile(jsonPath, "utf8");
  const report = JSON.parse(raw);

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Trevo Load Test Report</title>
    <style>
      :root {
        color-scheme: light;
        --bg: #f5efe4;
        --panel: #fffdf8;
        --text: #1f1a14;
        --muted: #726454;
        --accent: #8b5e34;
        --border: #dfd1bf;
      }
      body {
        margin: 0;
        padding: 32px;
        font-family: "Segoe UI", sans-serif;
        background: linear-gradient(180deg, #f9f3ea 0%, var(--bg) 100%);
        color: var(--text);
      }
      .wrap {
        max-width: 960px;
        margin: 0 auto;
      }
      .hero, .panel {
        background: var(--panel);
        border: 1px solid var(--border);
        border-radius: 20px;
        box-shadow: 0 16px 40px rgba(92, 66, 38, 0.08);
      }
      .hero {
        padding: 28px;
        margin-bottom: 24px;
      }
      .hero h1 {
        margin: 0 0 12px;
        font-size: 32px;
      }
      .hero p {
        margin: 4px 0;
        color: var(--muted);
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 16px;
        margin-bottom: 24px;
      }
      .card {
        padding: 18px;
        border-radius: 18px;
        background: #fffaf2;
        border: 1px solid var(--border);
      }
      .card strong {
        display: block;
        font-size: 26px;
        margin-top: 8px;
        color: var(--accent);
      }
      .panel {
        padding: 24px;
      }
      table {
        width: 100%;
        border-collapse: collapse;
      }
      th, td {
        text-align: left;
        padding: 12px 10px;
        border-bottom: 1px solid var(--border);
      }
      th {
        width: 35%;
        color: var(--muted);
        font-weight: 600;
      }
      .status-ok {
        color: #166534;
      }
      .status-bad {
        color: #b91c1c;
      }
      code {
        font-family: Consolas, monospace;
      }
    </style>
  </head>
  <body>
    <div class="wrap">
      <section class="hero">
        <h1>Trevo Load Test Report</h1>
        <p>Scenario: <code>${report.scenario}</code></p>
        <p>Mode: <code>${report.mode}</code></p>
        <p>Target: <code>${report.target}</code></p>
        <p>Org slug: <code>${report.orgSlug}</code></p>
        <p>Started at: <code>${report.startedAt}</code></p>
      </section>

      <section class="grid">
        <div class="card">
          Total requests
          <strong>${report.summary.totalRequests}</strong>
        </div>
        <div class="card">
          Success rate
          <strong>${(report.summary.successRate * 100).toFixed(2)}%</strong>
        </div>
        <div class="card">
          p95 latency
          <strong>${report.summary.p95Ms} ms</strong>
        </div>
        <div class="card">
          Throughput
          <strong>${report.summary.requestsPerSecond} req/s</strong>
        </div>
      </section>

      <section class="panel">
        <h2>Summary</h2>
        <table>
          ${renderMetricRow("Virtual users", report.config.vus)}
          ${renderMetricRow("Iterations per VU", report.config.iterationsPerVu)}
          ${renderMetricRow("Success count", report.summary.successCount)}
          ${renderMetricRow(
            "Failure count",
            `<span class="${report.summary.failureCount === 0 ? "status-ok" : "status-bad"}">${report.summary.failureCount}</span>`
          )}
          ${renderMetricRow("Duration", `${report.summary.durationMs} ms`)}
          ${renderMetricRow("Average latency", `${report.summary.avgMs} ms`)}
          ${renderMetricRow("p50 latency", `${report.summary.p50Ms} ms`)}
          ${renderMetricRow("p95 latency", `${report.summary.p95Ms} ms`)}
          ${renderMetricRow("p99 latency", `${report.summary.p99Ms} ms`)}
          ${renderMetricRow("Min latency", `${report.summary.minMs} ms`)}
          ${renderMetricRow("Max latency", `${report.summary.maxMs} ms`)}
        </table>
      </section>
    </div>
  </body>
</html>`;

  await fs.writeFile(htmlPath, html, "utf8");
  console.log(`HTML report written to ${htmlPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
