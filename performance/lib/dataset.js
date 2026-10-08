import { fail } from "k6";
import { isCategoryList, isProductPage, isSellerPage } from "./contracts.js";
import { requireJson } from "./requests.js";

const FIXTURE_PAGES = 5;
const FIXTURE_PAGE_SIZE = 100;
const HOT_PRODUCT_COUNT = 20;
const HEAD_TERM_COUNT = 8;
const MIN_TERM_LENGTH = 3;

export function loadCatalogDataset(baseUrl) {
  const products = [];
  for (let page = 0; page < FIXTURE_PAGES; page += 1) {
    const content = requireJson(
      `${baseUrl}/products?page=${page}&size=${FIXTURE_PAGE_SIZE}&sort=createdAt,desc`,
      isProductPage,
      "published product fixtures",
    ).content;
    products.push(...content);
    if (content.length < FIXTURE_PAGE_SIZE) {
      break;
    }
  }
  const categories = requireJson(
    `${baseUrl}/categories`,
    isCategoryList,
    "category fixtures",
  );
  const sellers = requireJson(
    `${baseUrl}/sellers?page=0&size=100`,
    isSellerPage,
    "approved seller fixtures",
  ).content;

  if (products.length === 0 || sellers.length === 0) {
    fail(
      "Catalog load testing requires at least one published product and approved seller.",
    );
  }

  const productIds = products.map((product) => product.id);
  const cartable = products.flatMap((product) => {
    const variant = (product.variants ?? []).find(
      (candidate) => candidate.available && (candidate.stockQuantity ?? 0) >= 2,
    );
    return variant ? [{ productId: product.id, variantId: variant.id }] : [];
  });
  const { head, tail } = extractTerms(products);
  return {
    cartable,
    categoryIds: categories.map((category) => category.id),
    headTerms: head,
    hotProductIds: productIds.slice(0, HOT_PRODUCT_COUNT),
    productIds,
    sellerIds: sellers.map((seller) => seller.id),
    tailTerms: tail.length > 0 ? tail : head,
  };
}

/**
 * Builds the search vocabulary from the catalog itself so queries match real listings. Frequent words
 * form a small head that repeats constantly; the rest is a long tail that is mostly cache-cold.
 */
function extractTerms(products) {
  const counts = new Map();
  for (const product of products) {
    const words = `${product.title} ${product.brand ?? ""}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= MIN_TERM_LENGTH);
    for (const word of new Set(words)) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  const ranked = [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([word]) => word);
  if (ranked.length === 0) {
    fail("Catalog fixtures contain no searchable words.");
  }
  return {
    head: ranked.slice(0, HEAD_TERM_COUNT),
    tail: ranked.slice(HEAD_TERM_COUNT),
  };
}
