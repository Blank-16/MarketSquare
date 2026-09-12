import { fail } from "k6";
import { isCategoryList, isProductPage, isSellerPage } from "./contracts.js";
import { requireJson } from "./requests.js";

export function loadCatalogDataset(baseUrl) {
  const products = requireJson(
    `${baseUrl}/products?page=0&size=100&sort=createdAt,desc`,
    isProductPage,
    "published product fixtures",
  ).content;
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

  return {
    categoryIds: categories.map((category) => category.id),
    productIds: products.map((product) => product.id),
    sellerIds: sellers.map((seller) => seller.id),
  };
}
