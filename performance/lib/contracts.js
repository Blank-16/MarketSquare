export function isCategoryList(value) {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (category) =>
        isIdentifier(category?.id) && isNonEmptyString(category?.name),
    )
  );
}

export function isProduct(value) {
  return (
    isIdentifier(value?.id) &&
    isIdentifier(value?.sellerId) &&
    isIdentifier(value?.categoryId) &&
    isNonEmptyString(value?.title) &&
    value?.status === "PUBLISHED" &&
    Array.isArray(value?.variants)
  );
}

export function isSuggestionList(value) {
  return (
    Array.isArray(value) &&
    value.length <= 10 &&
    value.every(
      (suggestion) =>
        isIdentifier(suggestion?.id) &&
        isNonEmptyString(suggestion?.title) &&
        typeof suggestion?.price === "number",
    )
  );
}

export function isCart(value) {
  return (
    Array.isArray(value?.items) &&
    typeof value?.subtotal === "number" &&
    typeof value?.total === "number" &&
    value.items.every(
      (line) =>
        isIdentifier(line?.productId) &&
        typeof line?.quantity === "number" &&
        line.quantity > 0,
    )
  );
}

export function isProductPage(value) {
  return isPage(value) && value.content.every(isProduct);
}

export function isSeller(value) {
  return (
    isIdentifier(value?.id) &&
    isNonEmptyString(value?.storeName) &&
    value?.status === "APPROVED"
  );
}

export function isSellerPage(value) {
  return isPage(value) && value.content.every(isSeller);
}

function isPage(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    Array.isArray(value.content) &&
    Number.isInteger(value.number) &&
    Number.isInteger(value.size) &&
    Number.isInteger(value.totalElements)
  );
}

function isIdentifier(value) {
  return typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
