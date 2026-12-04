"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function useUrlListState<T extends Record<string, string>>(defaults: T) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [state, setState] = useState<T>(() => {
    const next = { ...defaults };
    for (const key of Object.keys(defaults)) {
      const value = searchParams.get(key);
      if (value !== null) next[key as keyof T] = value as T[keyof T];
    }
    return next;
  });

  // Sync URL changes back to state (browser back/forward).
  useEffect(() => {
    setState((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const key of Object.keys(defaults)) {
        const value = searchParams.get(key) ?? defaults[key as keyof T];
        if (value !== prev[key as keyof T]) {
          next[key as keyof T] = value as T[keyof T];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Write state changes to URL.
  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    for (const key of Object.keys(defaults)) {
      const value = state[key as keyof T];
      if (value !== defaults[key as keyof T]) {
        params.set(key, String(value));
      } else {
        params.delete(key);
      }
    }
    const query = params.toString();
    if (query !== searchParams.toString()) {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, pathname, router]);

  return [state, setState] as const;
}

export function useListPageState<T extends Record<string, string>>(defaults: T) {
  const [state, setState] = useUrlListState(defaults);

  const search = state.q;
  const page = Number(state.page) || 1;

  const setSearch = (value: string) => {
    setState((prev) => ({ ...prev, q: value, page: "1" }));
  };

  const setPage = (value: number) => {
    setState((prev) => ({ ...prev, page: String(value) }));
  };

  const setFilter = (key: keyof T, value: string) => {
    setState((prev) => ({ ...prev, [key]: value, page: "1" }));
  };

  return { state, search, page, setSearch, setFilter, setPage };
}