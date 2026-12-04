import { renderHook, act } from "@testing-library/react";

// ---- Mock next/navigation ----
const pushMock = jest.fn();
const replaceMock = jest.fn();

let mockPathname = "/";
let mockSearch = "";
// Cache the URLSearchParams instance so its identity stays stable across
// renders (mirrors Next.js), only recreating when the search string changes.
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

import { useUrlListState, useListPageState } from "@/lib/use-url-list-state";

beforeEach(() => {
  pushMock.mockClear();
  replaceMock.mockClear();
  mockPathname = "/";
  mockSearch = "";
  cachedSearch = "__init__";
  cachedParams = null;
});

describe("useUrlListState", () => {
  it("initializes state from URL params, keeping defaults for missing keys", () => {
    mockSearch = "q=foo&page=3";
    cachedSearch = "__init__";
    cachedParams = null;
    const defaults = { q: "", page: "1", status: "all" };
    const { result } = renderHook(() => useUrlListState(defaults));
    expect(result.current[0]).toEqual({ q: "foo", page: "3", status: "all" });
  });

  it("initializes to defaults when URL has no params", () => {
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useUrlListState(defaults));
    expect(result.current[0]).toEqual({ q: "", page: "1" });
  });

  it("writes state changes to URL via router.replace, stripping default values", () => {
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useUrlListState(defaults));

    act(() => {
      result.current[1]({ q: "bar", page: "2" });
    });

    expect(replaceMock).toHaveBeenCalled();
    const lastCall = replaceMock.mock.calls[replaceMock.mock.calls.length - 1][0];
    expect(lastCall).toBe("/?q=bar&page=2");

    replaceMock.mockClear();
    act(() => {
      result.current[1]({ q: "", page: "1" });
    });
    // When state returns to defaults, the hook strips params; if the URL already
    // has no params (matches), router.replace is correctly NOT called.
    if (replaceMock.mock.calls.length > 0) {
      const lastCall2 = replaceMock.mock.calls[replaceMock.mock.calls.length - 1][0];
      expect(lastCall2).toBe("/");
    } else {
      expect(replaceMock).not.toHaveBeenCalled();
    }
  });

  it("syncs state from URL on browser back/forward (searchParams change)", () => {
    const defaults = { q: "", page: "1" };
    const { result, rerender } = renderHook(() => useUrlListState(defaults));

    mockSearch = "q=baz&page=4";
    cachedSearch = "__init__";
    cachedParams = null;
    rerender();

    expect(result.current[0]).toEqual({ q: "baz", page: "4" });
  });

  it("falls back to default when a param is removed from URL on back/forward", () => {
    mockSearch = "q=foo&page=2";
    cachedSearch = "__init__";
    cachedParams = null;
    const defaults = { q: "", page: "1" };
    const { result, rerender } = renderHook(() => useUrlListState(defaults));

    mockSearch = "";
    cachedSearch = "__init__";
    cachedParams = null;
    rerender();

    expect(result.current[0]).toEqual({ q: "", page: "1" });
  });
});

describe("useListPageState", () => {
  it("derives search and page from state", () => {
    mockSearch = "q=hello&page=3";
    cachedSearch = "__init__";
    cachedParams = null;
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));
    expect(result.current.search).toBe("hello");
    expect(result.current.page).toBe(3);
    expect(result.current.state).toEqual({ q: "hello", page: "3" });
  });

  it("setSearch updates q and resets page to 1", () => {
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));

    act(() => {
      result.current.setSearch("newquery");
    });

    expect(result.current.search).toBe("newquery");
    expect(result.current.page).toBe(1);
  });

  it("setPage updates page", () => {
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));

    act(() => {
      result.current.setPage(5);
    });

    expect(result.current.page).toBe(5);
  });

  it("setFilter updates a filter key and resets page to 1", () => {
    const defaults = { q: "", page: "1", status: "all" };
    const { result } = renderHook(() => useListPageState(defaults));

    act(() => {
      result.current.setFilter("status", "active");
    });

    expect(result.current.state.status).toBe("active");
    expect(result.current.page).toBe(1);
  });

  it("page defaults to 1 when page param is invalid", () => {
    mockSearch = "page=abc";
    cachedSearch = "__init__";
    cachedParams = null;
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));
    expect(result.current.page).toBe(1);
  });
});
