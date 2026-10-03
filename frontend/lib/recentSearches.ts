const STORAGE_KEY = "marketsquare:recent-searches";
export const MAX_RECENT_SEARCHES = 5;

function readRaw(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

export function readRecentSearches(): string[] {
  return readRaw().slice(0, MAX_RECENT_SEARCHES);
}

export function recordRecentSearch(term: string): string[] {
  const normalized = term.trim();
  if (!normalized) return readRecentSearches();
  const next = [
    normalized,
    ...readRaw().filter((entry) => entry.toLowerCase() !== normalized.toLowerCase()),
  ].slice(0, MAX_RECENT_SEARCHES);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    return next;
  }
  return next;
}

export function clearRecentSearches(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}
