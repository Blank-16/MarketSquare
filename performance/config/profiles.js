const JOURNEYS = [
  { exec: "catalogSearch", key: "catalog_search", share: 0.35 },
  { exec: "suggest", key: "suggest", share: 0.25 },
  { exec: "productDetail", key: "product_detail", share: 0.3 },
  { exec: "sellerDiscovery", key: "seller_discovery", share: 0.1 },
];

export function createOptions(environment) {
  const rates = distributeRate(environment.targetRps);
  return {
    discardResponseBodies: false,
    noConnectionReuse: false,
    scenarios: Object.fromEntries(
      JOURNEYS.map((journey) => [
        journey.key,
        createScenario(journey.exec, rates[journey.key], environment),
      ]),
    ),
    summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "p(99)", "max"],
    tags: {
      deployment: environment.deployment,
      profile: environment.profile,
      run_id: environment.runId,
      suite: "catalog-read",
    },
    thresholds: {
      checks: ["rate>0.999"],
      dropped_iterations: ["count==0"],
      // A run that sends nothing would otherwise pass every latency and error threshold.
      "http_reqs{journey:catalog_search}": ["count>0"],
      "http_reqs{journey:suggest}": ["count>0"],
      "http_reqs{journey:product_detail}": ["count>0"],
      "http_reqs{journey:seller_discovery}": ["count>0"],
      "http_req_duration{journey:catalog_search}": ["p(95)<750"],
      "http_req_duration{journey:product_detail}": ["p(95)<750"],
      "http_req_duration{journey:seller_discovery}": ["p(95)<750"],
      "http_req_duration{journey:suggest}": ["p(95)<300"],
      "http_req_failed{journey:catalog_search}": ["rate<0.001"],
      "http_req_failed{journey:product_detail}": ["rate<0.001"],
      "http_req_failed{journey:seller_discovery}": ["rate<0.001"],
      "http_req_failed{journey:suggest}": ["rate<0.001"],
    },
    userAgent: "MarketSquare-capacity-test/1.0",
  };
}

function createScenario(exec, rate, environment) {
  const allocation = {
    maxVUs: Math.max(4, rate * 4),
    preAllocatedVUs: Math.max(2, Math.ceil(rate * 1.25)),
  };
  if (environment.profile === "smoke") {
    return Object.assign({}, allocation, {
      duration: "15s",
      exec,
      executor: "constant-arrival-rate",
      gracefulStop: "15s",
      rate,
      timeUnit: "1s",
    });
  }

  const warmRate = Math.max(1, Math.ceil(rate / 2));
  return Object.assign({}, allocation, {
    exec,
    executor: "ramping-arrival-rate",
    gracefulStop: "30s",
    startRate: warmRate,
    stages: [
      {
        duration: environment.profile === "baseline" ? "30s" : "1m",
        target: rate,
      },
      {
        duration:
          environment.profile === "baseline"
            ? "1m"
            : environment.steadyDuration,
        target: rate,
      },
      {
        duration: environment.profile === "baseline" ? "30s" : "1m",
        target: 0,
      },
    ],
    timeUnit: "1s",
  });
}

function distributeRate(totalRate) {
  const rates = {};
  let allocated = 0;
  JOURNEYS.slice(0, -1).forEach((journey) => {
    rates[journey.key] = Math.max(1, Math.floor(totalRate * journey.share));
    allocated += rates[journey.key];
  });
  const last = JOURNEYS[JOURNEYS.length - 1];
  rates[last.key] = Math.max(1, totalRate - allocated);
  return rates;
}
