import { K6_VERSION } from "../config/environment.js";

const CATALOG_SUITE = {
  journeys: ["catalog_search", "suggest", "product_detail", "seller_discovery"],
  name: "catalog",
  readOnly: true,
};

export function buildSummary(data, environment, suite = CATALOG_SUITE) {
  const passed = thresholdsPassed(data.metrics);
  const report = {
    metadata: {
      baseUrl: environment.baseUrl,
      deployment: environment.deployment,
      generatedAt: new Date().toISOString(),
      k6Version: K6_VERSION,
      profile: environment.profile,
      readOnly: suite.readOnly,
      suite: suite.name,
      runId: environment.runId,
      targetRequestsPerSecond: environment.targetRps,
      thresholdsPassed: passed,
    },
    summary: data,
  };

  return {
    [environment.resultPath]: JSON.stringify(report, null, 2),
    stdout: formatConsoleSummary(data.metrics, environment, passed, suite),
  };
}

function formatConsoleSummary(metrics, environment, passed, suite) {
  const lines = [
    `MarketSquare ${suite.name} ${environment.profile}: ${passed ? "PASS" : "FAIL"}`,
    `Run ${environment.runId} targeted ${environment.targetRps} requests/s against ${environment.deployment}.`,
  ];
  for (const journey of suite.journeys) {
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
