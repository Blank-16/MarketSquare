const REQUESTS_PER_SESSION = 4;
const MAX_USERS = 100;
const USER_PATTERN = /^[^\s:,]+@[^\s:,]+:[^\s,]+$/;

/**
 * Parses MARKETPLACE_LOAD_USERS, a comma separated list of email:password pairs for dedicated test
 * accounts. Each virtual user owns one account, so concurrent sessions never share a cart.
 */
export function parseLoadUsers(value) {
  const entries = (value || "").split(",").filter((entry) => entry.length > 0);
  if (entries.length === 0) {
    throw new Error(
      "The cart suite requires MARKETPLACE_LOAD_USERS=email:password,email:password for dedicated test accounts.",
    );
  }
  if (
    entries.length > MAX_USERS ||
    !entries.every((entry) => USER_PATTERN.test(entry))
  ) {
    throw new Error(
      `MARKETPLACE_LOAD_USERS must hold 1 to ${MAX_USERS} email:password pairs.`,
    );
  }
  return entries.map((entry) => {
    const separator = entry.indexOf(":");
    return {
      email: entry.slice(0, separator),
      password: entry.slice(separator + 1),
    };
  });
}

export function assertCartSuiteAllowed(environment) {
  if (environment.deployment === "production") {
    throw new Error(
      "The cart suite changes carts for logged-in accounts and must never target production.",
    );
  }
}

/**
 * One scenario. Concurrency is capped at the number of accounts, so a system that cannot keep up
 * shows as dropped iterations and a failed threshold instead of hidden queueing.
 */
export function createCartOptions(environment, userCount) {
  const sessionsPerSecond = Math.max(
    1,
    Math.floor(environment.targetRps / REQUESTS_PER_SESSION),
  );
  const stages =
    environment.profile === "baseline"
      ? [
          { duration: "30s", target: sessionsPerSecond },
          { duration: "1m", target: sessionsPerSecond },
          { duration: "30s", target: 0 },
        ]
      : [
          { duration: "1m", target: sessionsPerSecond },
          { duration: environment.steadyDuration, target: sessionsPerSecond },
          { duration: "1m", target: 0 },
        ];
  const scenario =
    environment.profile === "smoke"
      ? {
          duration: "15s",
          executor: "constant-arrival-rate",
          rate: sessionsPerSecond,
          timeUnit: "1s",
        }
      : {
          executor: "ramping-arrival-rate",
          stages,
          startRate: Math.max(1, Math.ceil(sessionsPerSecond / 2)),
          timeUnit: "1s",
        };
  return {
    discardResponseBodies: false,
    scenarios: {
      cart_session: Object.assign({}, scenario, {
        exec: "cartSession",
        gracefulStop: "30s",
        maxVUs: userCount,
        preAllocatedVUs: Math.min(
          userCount,
          Math.max(2, sessionsPerSecond * 2),
        ),
      }),
    },
    summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "p(99)", "max"],
    tags: {
      deployment: environment.deployment,
      profile: environment.profile,
      run_id: environment.runId,
      suite: "cart-session",
    },
    thresholds: {
      checks: ["rate>0.999"],
      dropped_iterations: ["count==0"],
      // A run that sends nothing would otherwise pass every latency and error threshold.
      "http_reqs{journey:cart_view}": ["count>0"],
      "http_reqs{journey:cart_add}": ["count>0"],
      "http_reqs{journey:cart_update}": ["count>0"],
      "http_reqs{journey:cart_remove}": ["count>0"],
      "http_req_duration{journey:cart_add}": ["p(95)<750"],
      "http_req_duration{journey:cart_update}": ["p(95)<750"],
      "http_req_duration{journey:cart_remove}": ["p(95)<750"],
      "http_req_duration{journey:cart_view}": ["p(95)<750"],
      "http_req_failed{journey:cart_add}": ["rate<0.001"],
      "http_req_failed{journey:cart_update}": ["rate<0.001"],
      "http_req_failed{journey:cart_remove}": ["rate<0.001"],
      "http_req_failed{journey:cart_view}": ["rate<0.001"],
    },
    userAgent: "MarketSquare-capacity-test/1.0",
  };
}
