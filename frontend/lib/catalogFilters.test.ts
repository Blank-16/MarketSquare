import { describe, expect, it } from "vitest";
import { DEFAULT_SORT, defaultFilters, parseFilters, serializeFilters } from "@/lib/catalogFilters";

describe("catalog filters", () => {
  it("round-trips through the URL", () => {
    const filters = {
      q: "lamp",
      category: "home-living",
      minPrice: 25,
      maxPrice: 100,
      sort: "price,asc" as const,
      page: 2,
    };
    const query = serializeFilters(filters);
    expect(query).toBe("q=lamp&category=home-living&min=25&max=100&sort=price%2Casc&page=3");
    expect(parseFilters(new URLSearchParams(query))).toEqual(filters);
  });

  it("omits defaults", () => {
    expect(serializeFilters(defaultFilters)).toBe("");
    expect(serializeFilters({ ...defaultFilters, sort: DEFAULT_SORT, page: 0 })).toBe("");
  });

  it("rejects malformed values", () => {
    const parsed = parseFilters(new URLSearchParams("min=abc&max=-5&sort=drop table&page=0&q=%20x%20"));
    expect(parsed).toEqual({
      q: "x",
      category: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      sort: DEFAULT_SORT,
      page: 0,
    });
  });
});
