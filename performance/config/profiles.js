const JOURNEYS = [
  { exec: "catalogSearch", key: "catalog_search", share: 0.5 },
  { exec: "productDetail", key: "product_detail", share: 0.35 },
  { exec: "sellerDiscovery", key: "seller_discovery", share: 0.15 },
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
      "http_req_duration{journey:catalog_search}": ["p(95)<750"],
      "http_req_duration{journey:product_detail}": ["p(95)<750"],
      "http_req_duration{journey:seller_discovery}": ["p(95)<750"],
      "http_req_failed{journey:catalog_search}": ["rate<0.001"],
      "http_req_failed{journey:product_detail}": ["rate<0.001"],
      "http_req_failed{journey:seller_discovery}": ["rate<0.001"],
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
  const searchRate = Math.max(1, Math.floor(totalRate * JOURNEYS[0].share));
  const detailRate = Math.max(1, Math.floor(totalRate * JOURNEYS[1].share));
  return {
    catalog_search: searchRate,
    product_detail: detailRate,
    seller_discovery: totalRate - searchRate - detailRate,
  };
}
