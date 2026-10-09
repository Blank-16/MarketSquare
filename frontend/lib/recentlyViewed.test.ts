// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_RECENTLY_VIEWED,
  clearRecentlyViewed,
  readRecentlyViewed,
  recordRecentlyViewed,
} from "@/lib/recentlyViewed";

describe("recently viewed", () => {
  beforeEach(() => window.localStorage.clear());

  it("keeps the newest first and moves repeats to the front", () => {
    recordRecentlyViewed("a");
    recordRecentlyViewed("b");
    expect(recordRecentlyViewed("a")).toEqual(["a", "b"]);
  });

  it("caps the list", () => {
    for (let i = 0; i < MAX_RECENTLY_VIEWED + 3; i += 1) recordRecentlyViewed(`p${i}`);
    expect(readRecentlyViewed()).toHaveLength(MAX_RECENTLY_VIEWED);
    expect(readRecentlyViewed()[0]).toBe(`p${MAX_RECENTLY_VIEWED + 2}`);
  });

  it("ignores corrupt storage and clears", () => {
    window.localStorage.setItem("marketsquare:recently-viewed", '[1,"ok",null,""]');
    expect(readRecentlyViewed()).toEqual(["ok"]);
    window.localStorage.setItem("marketsquare:recently-viewed", "{bad");
    expect(readRecentlyViewed()).toEqual([]);
    recordRecentlyViewed("x");
    clearRecentlyViewed();
    expect(readRecentlyViewed()).toEqual([]);
  });
});
