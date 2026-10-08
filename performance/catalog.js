import { loadEnvironment } from "./config/environment.js";
import { createOptions } from "./config/profiles.js";
import { loadCatalogDataset } from "./lib/dataset.js";
import { buildSummary } from "./lib/summary.js";
import {
  runCatalogSearch,
  runProductDetail,
  runSellerDiscovery,
  runSuggest,
} from "./workloads/catalog.js";

const environment = loadEnvironment();

export const options = createOptions(environment);

export function setup() {
  return loadCatalogDataset(environment.baseUrl);
}

export function catalogSearch(dataset) {
  runCatalogSearch(dataset, environment.baseUrl);
}

export function productDetail(dataset) {
  runProductDetail(dataset, environment.baseUrl);
}

export function suggest(dataset) {
  runSuggest(dataset, environment.baseUrl);
}

export function sellerDiscovery(dataset) {
  runSellerDiscovery(dataset, environment.baseUrl);
}

export function handleSummary(data) {
  return buildSummary(data, environment);
}
