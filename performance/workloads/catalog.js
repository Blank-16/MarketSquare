import {
  isProduct,
  isProductPage,
  isSeller,
  isSellerPage,
} from "../lib/contracts.js";
import { getJson } from "../lib/requests.js";

const QUERIES = ["ceramic", "canvas", "silver", "lamp", "craft", "wall"];
const SORTS = ["createdAt,desc", "price,asc", "price,desc", "title,asc"];

export function runCatalogSearch(dataset, baseUrl) {
  const parameters = [
    "page=0",
    "size=20",
    `sort=${encodeURIComponent(select(SORTS))}`,
  ];
  if (Math.random() < 0.6) {
    parameters.push(`categoryId=${select(dataset.categoryIds)}`);
  }
  if (Math.random() < 0.45) {
    parameters.push(`q=${encodeURIComponent(select(QUERIES))}`);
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

export function runProductDetail(dataset, baseUrl) {
  getJson(
    `${baseUrl}/products/${select(dataset.productIds)}`,
    "product_detail",
    isProduct,
  );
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

function select(values) {
  return values[Math.floor(Math.random() * values.length)];
}
