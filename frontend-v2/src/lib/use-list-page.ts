"use client";

import { useCallback, useMemo, useState } from "react";
import { apiJson } from "@/lib/api";
import { useListPageState } from "@/lib/use-url-list-state";

export interface UseListPageOptions<T> {
  apiPath: string;
  defaults: Record<string, string>;
  filterFn: (row: T, search: string, state: Record<string, string>) => boolean;
  pageSize?: number;
}

export function useListPage<T>(options: UseListPageOptions<T>) {
  const { apiPath, defaults, filterFn, pageSize = 10 } = options;

  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { state: listState, search, page, setSearch, setFilter, setPage } = useListPageState(defaults);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiJson<T[]>(apiPath);
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [apiPath]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => filterFn(r, q, listState));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, search, listState]);

  const pagination = {
    current: page,
    pageSize,
    total: filtered.length,
    onChange: (nextPage: number) => setPage(nextPage),
  };

  return {
    rows,
    setRows,
    loading,
    error,
    setError,
    filtered,
    search,
    listState,
    setSearch,
    setFilter,
    fetchRows,
    pagination,
  };
}