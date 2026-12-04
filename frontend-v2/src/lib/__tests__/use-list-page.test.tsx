import { renderHook, act, waitFor } from "@testing-library/react";

// ---- Mock next/navigation ----
const pushMock = jest.fn();
const replaceMock = jest.fn();
let mockPathname = "/";
let mockSearch = "";
let cachedParams: URLSearchParams | null = null;
let cachedSearch = "__init__";

function getSearchParams() {
  if (cachedSearch !== mockSearch) {
    cachedSearch = mockSearch;
    cachedParams = new URLSearchParams(mockSearch);
  }
  return cachedParams as URLSearchParams;
}

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => mockPathname,
  useSearchParams: () => getSearchParams(),
}));

// ---- Mock apiJson ----
const apiJsonMock = jest.fn();
jest.mock("@/lib/api", () => ({
  apiJson: (...args: any[]) => apiJsonMock(...args),
}));

import { useListPage } from "@/lib/use-list-page";

const DEFAULTS_BASIC = { q: "", page: "1" };
const FILTER_FN_TRUE = () => true;

beforeEach(() => {
  pushMock.mockClear();
  replaceMock.mockClear();
  apiJsonMock.mockReset();
  mockPathname = "/";
  mockSearch = "";
  cachedSearch = "__init__";
  cachedParams = null;
});

describe("useListPage", () => {
  it("initializes with empty rows and loading true", () => {
    apiJsonMock.mockResolvedValue([]);
    const { result } = renderHook(() =>
      useListPage({
        apiPath: "/api/test.php",
        defaults: DEFAULTS_BASIC,
        filterFn: FILTER_FN_TRUE,
      })
    );
    expect(result.current.rows).toEqual([]);
    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBeNull();
    expect(result.current.search).toBe("");
    expect(result.current.pagination.current).toBe(1);
  });

  it("fetches rows from apiPath and sets loading false", async () => {
    const data = [{ id: 1, name: "A" }, { id: 2, name: "B" }];
    apiJsonMock.mockResolvedValue(data);
    const { result } = renderHook(() =>
      useListPage<{ id: number; name: string }>({
        apiPath: "/api/test.php",
        defaults: DEFAULTS_BASIC,
        filterFn: FILTER_FN_TRUE,
      })
    );

    await act(async () => {
      await result.current.fetchRows();
    });

    expect(apiJsonMock).toHaveBeenCalledWith("/api/test.php");
    expect(result.current.rows).toEqual(data);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("sets error when fetch fails", async () => {
    apiJsonMock.mockRejectedValue(new Error("Network error"));
    const { result } = renderHook(() =>
      useListPage<{ id: number }>({
        apiPath: "/api/test.php",
        defaults: DEFAULTS_BASIC,
        filterFn: FILTER_FN_TRUE,
      })
    );

    await act(async () => {
      await result.current.fetchRows();
    });

    expect(result.current.rows).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe("Network error");
  });

  it("filters rows by search and state via filterFn", async () => {
    const data = [
      { id: 1, name: "Alpha", status: "open" },
      { id: 2, name: "Beta", status: "closed" },
    ];
    apiJsonMock.mockResolvedValue(data);
    const defaults = { q: "", status: "", page: "1" };
    const filterFn = (r: any, q: string, state: Record<string, string>) => {
      const matchSearch = !q || r.name.toLowerCase().includes(q);
      const matchStatus = !state.status || r.status === state.status;
      return matchSearch && matchStatus;
    };
    const { result } = renderHook(() =>
      useListPage<any>({
        apiPath: "/api/test.php",
        defaults,
        filterFn,
      })
    );

    await act(async () => {
      await result.current.fetchRows();
    });

    expect(result.current.filtered).toHaveLength(2);

    act(() => {
      result.current.setSearch("alpha");
    });
    expect(result.current.search).toBe("alpha");
    expect(result.current.filtered).toHaveLength(1);
    expect(result.current.filtered[0].id).toBe(1);

    act(() => {
      result.current.setFilter("status", "closed");
    });
    expect(result.current.filtered).toHaveLength(0);
  });

  it("paginates with pageSize and onChange", async () => {
    const data = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
    apiJsonMock.mockResolvedValue(data);
    const { result } = renderHook(() =>
      useListPage<any>({
        apiPath: "/api/test.php",
        defaults: DEFAULTS_BASIC,
        filterFn: FILTER_FN_TRUE,
        pageSize: 10,
      })
    );

    await act(async () => {
      await result.current.fetchRows();
    });

    expect(result.current.pagination.total).toBe(25);
    expect(result.current.pagination.pageSize).toBe(10);
    expect(result.current.pagination.current).toBe(1);

    act(() => {
      result.current.pagination.onChange(2);
    });
    expect(result.current.pagination.current).toBe(2);
  });

  it("handles non-array response gracefully", async () => {
    apiJsonMock.mockResolvedValue({ message: "not an array" });
    const { result } = renderHook(() =>
      useListPage<any>({
        apiPath: "/api/test.php",
        defaults: DEFAULTS_BASIC,
        filterFn: FILTER_FN_TRUE,
      })
    );

    await act(async () => {
      await result.current.fetchRows();
    });

    expect(result.current.rows).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  it("setRows allows manual row updates", async () => {
    apiJsonMock.mockResolvedValue([{ id: 1, name: "A" }]);
    const { result } = renderHook(() =>
      useListPage<any>({
        apiPath: "/api/test.php",
        defaults: DEFAULTS_BASIC,
        filterFn: FILTER_FN_TRUE,
      })
    );

    await act(async () => {
      await result.current.fetchRows();
    });

    act(() => {
      result.current.setRows([{ id: 2, name: "B" }]);
    });

    expect(result.current.rows).toEqual([{ id: 2, name: "B" }]);
  });
});

describe("buildBackHref", () => {
  it("preserves params except excluded keys", () => {
    const { buildBackHref } = require("@/lib/use-url-list-state");
    const params = new URLSearchParams("q=foo&page=2&id=5");
    expect(buildBackHref("/repair", params)).toBe("/repair?q=foo&page=2");
    expect(buildBackHref("/repair", params, ["id", "page"])).toBe("/repair?q=foo");
    expect(buildBackHref("/repair", new URLSearchParams())).toBe("/repair");
  });
});

describe("useListPage URL state", () => {
  const DEFAULTS = { q: "", status: "", page: "1" };

  interface Row { id: number; name: string; status: string }

  const ROWS: Row[] = [
    { id: 1, name: "Alpha pump", status: "open" },
    { id: 2, name: "Beta valve", status: "closed" },
    { id: 3, name: "Alpha motor", status: "closed" },
  ];

  const filterFn = (r: Row, q: string, state: Record<string, string>) => {
    const matchSearch = !q || r.name.toLowerCase().includes(q);
    const matchStatus = !state.status || r.status === state.status;
    return matchSearch && matchStatus;
  };

  function setUrl(search: string) {
    mockSearch = search;
    cachedSearch = "__init__";
    cachedParams = null;
  }

  it("restores search, filter and page from the URL on a refresh", async () => {
    setUrl("q=alpha&status=closed&page=2");
    apiJsonMock.mockResolvedValue(ROWS);
    const { result } = renderHook(() =>
      useListPage<Row>({
        apiPath: "/api/test.php",
        defaults: DEFAULTS,
        filterFn,
      })
    );

    await act(async () => {
      await result.current.fetchRows();
    });

    expect(result.current.search).toBe("alpha");
    expect(result.current.listState.status).toBe("closed");
    expect(result.current.pagination.current).toBe(2);
    expect(result.current.filtered.map((r) => r.id)).toEqual([3]);
  });

  it("resets to page 1 and writes the filter to the URL", async () => {
    setUrl("q=alpha&page=3");
    apiJsonMock.mockResolvedValue(ROWS);
    const { result } = renderHook(() =>
      useListPage<Row>({
        apiPath: "/api/test.php",
        defaults: DEFAULTS,
        filterFn,
      })
    );

    await act(async () => {
      await result.current.fetchRows();
    });

    act(() => {
      result.current.setFilter("status", "open");
    });

    const calls = replaceMock.mock.calls;
    const url = calls.length ? (calls[calls.length - 1][0] as string) : "";
    expect(url).toBe("/?q=alpha&status=open");
    expect(result.current.pagination.current).toBe(1);
    expect(result.current.filtered.map((r) => r.id)).toEqual([1]);
  });

  it("counts only filtered rows in pagination.total", async () => {
    apiJsonMock.mockResolvedValue(ROWS);
    const { result } = renderHook(() =>
      useListPage<Row>({
        apiPath: "/api/test.php",
        defaults: DEFAULTS,
        filterFn,
      })
    );

    await act(async () => {
      await result.current.fetchRows();
    });

    expect(result.current.pagination.total).toBe(3);

    act(() => {
      result.current.setSearch("alpha");
    });

    expect(result.current.pagination.total).toBe(2);
  });

  it("re-applies URL search and filter on browser back/forward", async () => {
    setUrl("q=alpha");
    apiJsonMock.mockResolvedValue(ROWS);
    const { result, rerender } = renderHook(() =>
      useListPage<Row>({
        apiPath: "/api/test.php",
        defaults: DEFAULTS,
        filterFn,
      })
    );

    await act(async () => {
      await result.current.fetchRows();
    });
    expect(result.current.filtered.map((r) => r.id)).toEqual([1, 3]);

    setUrl("q=&status=closed&page=2");
    rerender();

    expect(result.current.search).toBe("");
    expect(result.current.listState.status).toBe("closed");
    expect(result.current.pagination.current).toBe(2);
    expect(result.current.filtered.map((r) => r.id)).toEqual([2, 3]);

    setUrl("q=alpha");
    rerender();

    expect(result.current.search).toBe("alpha");
    expect(result.current.listState.status).toBe("");
    expect(result.current.pagination.current).toBe(1);
    expect(result.current.filtered.map((r) => r.id)).toEqual([1, 3]);
  });
});
