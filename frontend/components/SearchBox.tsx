"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Clock, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { formatMoney } from "@/lib/commerce";
import { clearRecentSearches, readRecentSearches, recordRecentSearch } from "@/lib/recentSearches";
import { productService } from "@/services/productService";

const MIN_QUERY_LENGTH = 2;
const SUGGESTION_LIMIT = 5;
const DEBOUNCE_MS = 250;

type Option =
  | { key: string; kind: "product"; label: string; detail: string; href: string }
  | { key: string; kind: "search"; label: string; term: string }
  | { key: string; kind: "recent"; label: string; term: string };

export function SearchBox() {
  const router = useRouter();
  const listId = useId();
  const containerRef = useRef<HTMLFormElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  const debounced = useDebouncedValue(query.trim(), DEBOUNCE_MS);
  const suggestionsEnabled = debounced.length >= MIN_QUERY_LENGTH;

  const suggestions = useQuery({
    queryKey: ["search-suggestions", debounced],
    queryFn: () => productService.search({ q: debounced, size: SUGGESTION_LIMIT, page: 0 }),
    enabled: suggestionsEnabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: false,
  });

  const trimmed = query.trim();
  const options: Option[] = trimmed
    ? [
        ...(suggestionsEnabled
          ? (suggestions.data?.content ?? []).map((product): Option => ({
              key: `product-${product.id}`,
              kind: "product",
              label: product.title,
              detail: formatMoney(product.price),
              href: `/products/${product.id}`,
            }))
          : []),
        { key: "search-all", kind: "search", label: `Search for "${trimmed}"`, term: trimmed },
      ]
    : recent.map((term): Option => ({ key: `recent-${term}`, kind: "recent", label: term, term }));

  function close() {
    setOpen(false);
    setActiveIndex(-1);
  }

  function runSearch(term: string) {
    const normalized = term.trim();
    if (normalized) setRecent(recordRecentSearch(normalized));
    const next = new URLSearchParams();
    if (normalized) next.set("q", normalized);
    setQuery(normalized);
    close();
    router.push(`/?${next.toString()}`);
  }

  function choose(option: Option) {
    if (option.kind === "product") {
      setRecent(recordRecentSearch(trimmed));
      close();
      router.push(option.href);
      return;
    }
    runSearch(option.term);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const option = options[activeIndex];
    if (option) choose(option);
    else runSearch(query);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      close();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (!open) setOpen(true);
    if (options.length === 0) return;
    const step = event.key === "ArrowDown" ? 1 : -1;
    setActiveIndex((current) => (current + step + options.length) % options.length);
  }

  const expanded = open && options.length > 0;

  return (
    <form
      ref={containerRef}
      onSubmit={submit}
      role="search"
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget)) close();
      }}
      className="relative order-3 w-full lg:order-none lg:max-w-xl lg:flex-1"
    >
      <div className="flex h-11 items-center rounded-full border border-teal-500/15 bg-canvas-2/80 pr-1 pl-4 focus-within:border-brand-500/60 focus-within:shadow-glow dark:border-slate-700/40">
        <label htmlFor="site-search" className="sr-only">
          Search products
        </label>
        <Search aria-hidden="true" className="shrink-0 text-ink-500" size={17} />
        <input
          id="site-search"
          type="search"
          role="combobox"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={expanded && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          autoComplete="off"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onFocus={() => {
            setRecent(readRecentSearches());
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search lamps, prints, jewelry, craft kits"
          className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-ink-950 outline-none placeholder:text-ink-500"
        />
        <button
          type="submit"
          className="h-9 rounded-full bg-primary px-4 text-sm font-medium text-on-primary hover:bg-primary-hover"
        >
          Search
        </button>
      </div>

      <ul
        id={listId}
        role="listbox"
        aria-label={trimmed ? "Search suggestions" : "Recent searches"}
        hidden={!expanded}
        className="frost glass-strong absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-2xl py-1.5 shadow-float"
      >
        {!trimmed && (
          <li role="presentation" className="flex items-center justify-between px-4 pt-1.5 pb-1">
            <span className="text-[11px] font-semibold tracking-wider text-ink-500 uppercase">
              Recent searches
            </span>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                clearRecentSearches();
                setRecent([]);
              }}
              className="text-xs font-medium text-brand-700 hover:underline"
            >
              Clear
            </button>
          </li>
        )}
        {options.map((option, index) => (
          <li
            key={option.key}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === activeIndex}
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => setActiveIndex(index)}
            onClick={() => choose(option)}
            className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm ${index === activeIndex ? "bg-brand-50 text-brand-700" : "text-ink-950"}`}
          >
            {option.kind === "recent" && (
              <Clock aria-hidden="true" size={15} className="shrink-0 text-ink-500" />
            )}
            {option.kind === "search" && (
              <Search aria-hidden="true" size={15} className="shrink-0 text-ink-500" />
            )}
            <span className="min-w-0 flex-1 truncate">{option.label}</span>
            {option.kind === "product" && (
              <span className="shrink-0 text-xs text-ink-500 tabular-nums">{option.detail}</span>
            )}
          </li>
        ))}
        {suggestionsEnabled && suggestions.isFetching && (
          <li role="presentation" className="px-4 py-1.5 text-xs text-ink-500">
            Searching
          </li>
        )}
      </ul>
    </form>
  );
}
