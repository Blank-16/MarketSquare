const SUPPORTED_PROFILES = new Set(["smoke", "baseline", "capacity"]);
const DURATION_PATTERN = /^[1-9]\d*[smh]$/;
const LOCAL_HTTP_HOST_PATTERN =
  /^http:\/\/(localhost|127\.0\.0\.1|host\.docker\.internal)(:\d+)?(\/|$)/;

export const K6_VERSION = "2.2.0";

export function loadEnvironment() {
  const profile = (__ENV.MARKETPLACE_LOAD_PROFILE || "smoke").toLowerCase();
  if (!SUPPORTED_PROFILES.has(profile)) {
    throw new Error(`Unsupported MARKETPLACE_LOAD_PROFILE: ${profile}`);
  }

  const baseUrl = normalizeBaseUrl(
    __ENV.MARKETPLACE_BASE_URL || "http://localhost:8080/api/v1",
  );
  const deployment = (__ENV.MARKETPLACE_DEPLOYMENT || "local").toLowerCase();
  if (
    deployment === "production" &&
    __ENV.MARKETPLACE_PRODUCTION_APPROVED !== "yes"
  ) {
    throw new Error(
      "Production load requires MARKETPLACE_PRODUCTION_APPROVED=yes and an approved change window.",
    );
  }

  const targetRps = parseTargetRps(profile, __ENV.MARKETPLACE_TARGET_RPS);
  const steadyDuration = __ENV.MARKETPLACE_TEST_DURATION || "5m";
  if (!DURATION_PATTERN.test(steadyDuration)) {
    throw new Error(
      "MARKETPLACE_TEST_DURATION must use a positive k6 duration such as 5m or 1h.",
    );
  }

  const resultPath = __ENV.MARKETPLACE_RESULT_PATH || "catalog-summary.json";
  if (!/^(?!.*\.\.)[A-Za-z0-9_./-]+\.json$/.test(resultPath)) {
    throw new Error(
      "MARKETPLACE_RESULT_PATH must be a JSON path without parent traversal.",
    );
  }

  return Object.freeze({
    baseUrl,
    deployment,
    profile,
    productionApproved: __ENV.MARKETPLACE_PRODUCTION_APPROVED === "yes",
    resultPath,
    runId: __ENV.MARKETPLACE_RUN_ID || `${profile}-manual`,
    steadyDuration,
    targetRps,
  });
}

function normalizeBaseUrl(value) {
  const normalized = value.replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s?#]+$/.test(normalized)) {
    throw new Error(
      "MARKETPLACE_BASE_URL must be an HTTP(S) URL without query parameters or fragments.",
    );
  }
  if (normalized.includes("@")) {
    throw new Error(
      "MARKETPLACE_BASE_URL must not contain embedded credentials.",
    );
  }
  if (
    normalized.startsWith("http://") &&
    !LOCAL_HTTP_HOST_PATTERN.test(normalized)
  ) {
    throw new Error("Non-local load-test targets must use HTTPS.");
  }
  return normalized;
}

function parseTargetRps(profile, value) {
  if (profile !== "capacity") {
    return profile === "baseline" ? 30 : 3;
  }
  if (!/^\d+$/.test(value || "")) {
    throw new Error(
      "The capacity profile requires an integer MARKETPLACE_TARGET_RPS.",
    );
  }
  const target = Number(value);
  if (!Number.isSafeInteger(target) || target < 3 || target > 10000) {
    throw new Error(
      "MARKETPLACE_TARGET_RPS must be between 3 and 10000 requests per second.",
    );
  }
  return target;
}
