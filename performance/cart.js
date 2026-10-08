import { loadEnvironment } from "./config/environment.js";
import {
  assertCartSuiteAllowed,
  createCartOptions,
  parseLoadUsers,
} from "./config/cart_profile.js";
import { loadCatalogDataset } from "./lib/dataset.js";
import { buildSummary } from "./lib/summary.js";
import { loginUsers, runCartSession } from "./workloads/cart.js";

const environment = loadEnvironment();
assertCartSuiteAllowed(environment);
const users = parseLoadUsers(__ENV.MARKETPLACE_LOAD_USERS);

export const options = createCartOptions(environment, users.length);

export function setup() {
  const dataset = loadCatalogDataset(environment.baseUrl);
  return {
    cartable: dataset.cartable,
    accounts: loginUsers(environment.baseUrl, users),
  };
}

export function cartSession(dataset) {
  runCartSession(dataset, environment.baseUrl);
}

export function handleSummary(data) {
  return buildSummary(data, environment, {
    journeys: ["cart_view", "cart_add", "cart_update", "cart_remove"],
    name: "cart-session",
    readOnly: false,
  });
}
