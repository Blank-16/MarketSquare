import {
  isProduct,
  isProductPage,
  isSeller,
  isSellerPage,
  isSuggestionList,
} from "../lib/contracts.js";
import { getJson } from "../lib/requests.js";

const SORTS = ["createdAt,desc", "price,asc", "price,desc", "title,asc"];
const HEAD_QUERY_SHARE = 0.3;
const TWO_TERM_SHARE = 0.25;
const NO_MATCH_SHARE = 0.05;
const HOT_PRODUCT_SHARE = 0.7;
const MAX_SUGGEST_PREFIX = 8;

export function runCatalogSearch(dataset, baseUrl) {
  const parameters = [
    `page=${pickPage()}`,
    "size=20",
    `sort=${encodeURIComponent(select(SORTS))}`,
  ];
  if (Math.random() < 0.6) {
    parameters.push(`categoryId=${select(dataset.categoryIds)}`);
  }
  if (Math.random() < 0.45) {
    parameters.push(`q=${encodeURIComponent(pickQuery(dataset))}`);
  }
  if (Math.random() < 0.25) {
    parameters.push("minPrice=20", "maxPrice=150");
  }
  getJson(
    `${baseUrl}/products?${parameters.join("&")}`,
    "catalog_search",
    isProductPage,
  );
}

/** Mimics typing: a prefix of a real catalog word, at least three characters long. */
export function runSuggest(dataset, baseUrl) {
  const word = select(
    Math.random() < HEAD_QUERY_SHARE ? dataset.headTerms : dataset.tailTerms,
  );
  const length = Math.min(
    word.length,
    3 + Math.floor(Math.random() * (MAX_SUGGEST_PREFIX - 2)),
  );
  getJson(
    `${baseUrl}/products/suggest?q=${encodeURIComponent(word.slice(0, length))}`,
    "suggest",
    isSuggestionList,
  );
}

export function runProductDetail(dataset, baseUrl) {
  const ids =
    Math.random() < HOT_PRODUCT_SHARE
      ? dataset.hotProductIds
      : dataset.productIds;
  getJson(`${baseUrl}/products/${select(ids)}`, "product_detail", isProduct);
}

export function runSellerDiscovery(dataset, baseUrl) {
  if (Math.random() < 0.6) {
    getJson(
      `${baseUrl}/sellers?page=0&size=24`,
      "seller_discovery",
      isSellerPage,
    );
    return;
  }
  getJson(
    `${baseUrl}/sellers/${select(dataset.sellerIds)}`,
    "seller_discovery",
    isSeller,
  );
}

/**
 * Real shoppers repeat a few popular words but mostly ask for different things. A tiny fixed
 * vocabulary would keep every request inside the per-instance cache and hide database search cost.
 */
function pickQuery(dataset) {
  if (Math.random() < NO_MATCH_SHARE) {
    return Math.random().toString(36).slice(2, 9);
  }
  if (Math.random() < HEAD_QUERY_SHARE) {
    return select(dataset.headTerms);
  }
  const first = select(dataset.tailTerms);
  return Math.random() < TWO_TERM_SHARE
    ? `${first} ${select(dataset.tailTerms)}`
    : first;
}

/** Most visits stop on the first page; a few paginate. */
function pickPage() {
  const roll = Math.random();
  if (roll < 0.7) {
    return 0;
  }
  return roll < 0.9 ? 1 : 2 + Math.floor(Math.random() * 3);
}

function select(values) {
  return values[Math.floor(Math.random() * values.length)];
}
