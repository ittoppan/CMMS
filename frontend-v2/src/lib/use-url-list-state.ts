"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type ListState = Record<string, string>;

function readState(defaults: ListState, params: URLSearchParams): ListState {
  const next = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const value = params.get(key);
    if (value !== null) next[key] = value;
  }
  return next;
}

export function useUrlListState(defaults: ListState) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [state, setState] = useState<ListState>(() => readState(defaults, searchParams));

  // Sync URL changes back to state (browser back/forward) during render:
  // an effect would re-render a second time for the same navigation.
  const [syncedParams, setSyncedParams] = useState(searchParams);
  if (syncedParams !== searchParams) {
    setSyncedParams(searchParams);
    setState(readState(defaults, searchParams));
  }

  // Tracks whether the next searchParams update comes from our own router.replace,
  // so the state-to-URL effect can skip its redundant second execution.
  const selfUpdateRef = useRef(false);

  // Write state changes to URL.
  useEffect(() => {
    if (selfUpdateRef.current) {
      selfUpdateRef.current = false;
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    for (const key of Object.keys(defaults)) {
      if (state[key] === defaults[key]) {
        params.delete(key);
      } else {
        params.set(key, state[key]);
      }
    }
    const query = params.toString();
    if (query !== searchParams.toString()) {
      selfUpdateRef.current = true;
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }
  }, [state, pathname, router, defaults, searchParams]);

  return [state, setState] as const;
}

export function useListPageState(defaults: ListState) {
  const [state, setState] = useUrlListState(defaults);

  const update = (patch: ListState) =>
    setState((prev) => ({ ...prev, ...patch }));

  return {
    state,
    search: state.q ?? "",
    page: Number(state.page) || 1,
    setSearch: (value: string) => update({ q: value, page: "1" }),
    setFilter: (key: string, value: string) => update({ [key]: value, page: "1" }),
    setPage: (value: number) => update({ page: String(value) }),
  };
}

/**
 * Build a back-navigation href that preserves list state (search, filters, page)
 * from the current URL search params. Strips excluded keys (default: "id").
 */
export function buildBackHref(
  basePath: string,
  searchParams: URLSearchParams,
  exclude: string[] = ["id"]
): string {
  const params = new URLSearchParams();
  searchParams.forEach((value, key) => {
    if (!exclude.includes(key)) params.set(key, value);
  });
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/**
 * Build a list-page navigation href (view/form/create) that preserves the
 * current list state (search, filters, page) from the URL search params, while
 * applying any extra params (e.g. an entity `id`).
 *
 * Returns `basePath` (no query string) when there is nothing to preserve.
 */
export function buildListHref(
  basePath: string,
  searchParams: URLSearchParams,
  extra?: Record<string, string | number>
): string {
  const params = new URLSearchParams(searchParams.toString());
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

// Alias kept for callers that prefer the shorter name.
export const listHref = buildListHref;

