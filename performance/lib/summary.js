import { K6_VERSION } from "../config/environment.js";

const JOURNEYS = ["catalog_search", "product_detail", "seller_discovery"];

export function buildSummary(data, environment) {
  const passed = thresholdsPassed(data.metrics);
  const report = {
    metadata: {
      baseUrl: environment.baseUrl,
      deployment: environment.deployment,
      generatedAt: new Date().toISOString(),
      k6Version: K6_VERSION,
      profile: environment.profile,
      readOnly: true,
      runId: environment.runId,
      targetRequestsPerSecond: environment.targetRps,
      thresholdsPassed: passed,
    },
    summary: data,
  };

  return {
    [environment.resultPath]: JSON.stringify(report, null, 2),
    stdout: formatConsoleSummary(data.metrics, environment, passed),
  };
}

function formatConsoleSummary(metrics, environment, passed) {
  const lines = [
    `MarketSquare catalog ${environment.profile}: ${passed ? "PASS" : "FAIL"}`,
    `Run ${environment.runId} targeted ${environment.targetRps} requests/s against ${environment.deployment}.`,
  ];
  for (const journey of JOURNEYS) {
    const duration =
      metrics[`http_req_duration{journey:${journey}}`]?.values?.["p(95)"];
    const failures =
      metrics[`http_req_failed{journey:${journey}}`]?.values?.rate;
    lines.push(
      `${journey}: p95=${formatNumber(duration, "ms")} error_rate=${formatPercent(failures)}`,
    );
  }
  lines.push(`Machine-readable result: ${environment.resultPath}`);
  return `${lines.join("\n")}\n`;
}

function thresholdsPassed(metrics) {
  return Object.values(metrics).every((metric) =>
    Object.values(metric.thresholds || {}).every(
      (threshold) => threshold.ok !== false,
    ),
  );
}

function formatNumber(value, suffix) {
  return typeof value === "number" ? `${value.toFixed(2)}${suffix}` : "n/a";
}

function formatPercent(value) {
  return typeof value === "number" ? `${(value * 100).toFixed(3)}%` : "n/a";
}
