// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_RECENT_SEARCHES,
  clearRecentSearches,
  readRecentSearches,
  recordRecentSearch,
} from "@/lib/recentSearches";

describe("recent searches", () => {
  beforeEach(() => window.localStorage.clear());

  it("stores newest first and dedupes case-insensitively", () => {
    recordRecentSearch("lamp");
    recordRecentSearch("print");
    expect(recordRecentSearch("LAMP")).toEqual(["LAMP", "print"]);
  });

  it("caps the list and ignores blanks", () => {
    for (let i = 0; i < MAX_RECENT_SEARCHES + 3; i += 1) recordRecentSearch(`term ${i}`);
    recordRecentSearch("   ");
    expect(readRecentSearches()).toHaveLength(MAX_RECENT_SEARCHES);
    expect(readRecentSearches()[0]).toBe(`term ${MAX_RECENT_SEARCHES + 2}`);
  });

  it("recovers from corrupt storage and clears", () => {
    window.localStorage.setItem("marketsquare:recent-searches", "{not json");
    expect(readRecentSearches()).toEqual([]);
    recordRecentSearch("kit");
    clearRecentSearches();
    expect(readRecentSearches()).toEqual([]);
  });
});
