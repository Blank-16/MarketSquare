const STORAGE_KEY = "marketsquare:recently-viewed";
export const MAX_RECENTLY_VIEWED = 8;

function readRaw(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((entry): entry is string => typeof entry === "string" && entry.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function readRecentlyViewed(): string[] {
  return readRaw().slice(0, MAX_RECENTLY_VIEWED);
}

/** Newest first, no duplicates, capped. Stores ids only, so prices and stock are never stale. */
export function recordRecentlyViewed(productId: string): string[] {
  const next = [productId, ...readRaw().filter((id) => id !== productId)].slice(0, MAX_RECENTLY_VIEWED);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    return next;
  }
  return next;
}

export function clearRecentlyViewed(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}
