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

function lastReplaceUrl() {
  const calls = replaceMock.mock.calls;
  return calls.length ? (calls[calls.length - 1][0] as string) : undefined;
}

/** Simulate the router having navigated to a new search string. */
function setUrl(search: string) {
  mockSearch = search;
  cachedSearch = "__init__";
  cachedParams = null;
}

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
    setUrl("q=foo&page=3");
    const defaults = { q: "", page: "1", status: "all" };
    const { result } = renderHook(() => useUrlListState(defaults));
    expect(result.current[0]).toEqual({ q: "foo", page: "3", status: "all" });
  });

  it("initializes to defaults when URL has no params", () => {
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useUrlListState(defaults));
    expect(result.current[0]).toEqual({ q: "", page: "1" });
  });

  it("writes state changes to URL via router.replace", () => {
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useUrlListState(defaults));

    act(() => {
      result.current[1]({ q: "bar", page: "2" });
    });

    expect(replaceMock).toHaveBeenCalledTimes(1);
    expect(lastReplaceUrl()).toBe("/?q=bar&page=2");
  });

  it("strips params whose values return to defaults", () => {
    setUrl("q=foo&status=active&page=2");
    const defaults = { q: "", status: "", page: "1" };
    const { result } = renderHook(() => useUrlListState(defaults));

    act(() => {
      result.current[1]({ q: "", status: "", page: "1" });
    });

    expect(lastReplaceUrl()).toBe("/");
  });

  it("does not call router.replace when the URL is already canonical", () => {
    setUrl("q=foo");
    const defaults = { q: "", page: "1" };
    renderHook(() => useUrlListState(defaults));
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it("normalizes redundant default params in the URL once and then stops", () => {
    setUrl("q=foo&page=1");
    const defaults = { q: "", page: "1" };
    const { result, rerender } = renderHook(() => useUrlListState(defaults));

    expect(lastReplaceUrl()).toBe("/?q=foo");

    setUrl("q=foo");
    rerender();

    expect(replaceMock).toHaveBeenCalledTimes(1);
    expect(result.current[0]).toEqual({ q: "foo", page: "1" });
  });

  it("preserves unrelated URL params when writing list state", () => {
    setUrl("tab=history&q=foo");
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useUrlListState(defaults));

    act(() => {
      result.current[1]({ q: "foo", page: "3" });
    });

    expect(lastReplaceUrl()).toBe("/?tab=history&q=foo&page=3");
  });

  it("encodes search values written to the URL", () => {
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useUrlListState(defaults));

    act(() => {
      result.current[1]({ q: "pump & valve?", page: "1" });
    });

    expect(lastReplaceUrl()).toBe("/?q=pump+%26+valve%3F");
  });

  it("keeps its state when the URL is updated by its own replace", () => {
    const defaults = { q: "", page: "1" };
    const { result, rerender } = renderHook(() => useUrlListState(defaults));

    act(() => {
      result.current[1]({ q: "bar", page: "2" });
    });
    expect(lastReplaceUrl()).toBe("/?q=bar&page=2");

    // Next re-renders with the new search params after router.replace.
    setUrl("q=bar&page=2");
    rerender();

    expect(result.current[0]).toEqual({ q: "bar", page: "2" });
    expect(replaceMock).toHaveBeenCalledTimes(1);
  });

  it("syncs state from URL on browser back/forward (searchParams change)", () => {
    const defaults = { q: "", page: "1" };
    const { result, rerender } = renderHook(() => useUrlListState(defaults));

    setUrl("q=baz&page=4");
    rerender();

    expect(result.current[0]).toEqual({ q: "baz", page: "4" });
  });

  it("restores search, filter and page when navigating back to a previous URL", () => {
    setUrl("q=pump&status=active&page=2");
    const defaults = { q: "", status: "", page: "1" };
    const { result, rerender } = renderHook(() => useUrlListState(defaults));
    expect(result.current[0]).toEqual({ q: "pump", status: "active", page: "2" });

    // Forward: user cleared the search.
    setUrl("q=&status=active&page=1");
    rerender();
    expect(result.current[0]).toEqual({ q: "", status: "active", page: "1" });

    // Back: the browser returns to the previous entry.
    setUrl("q=pump&status=active&page=2");
    rerender();
    expect(result.current[0]).toEqual({ q: "pump", status: "active", page: "2" });
  });

  it("falls back to default when a param is removed from URL on back/forward", () => {
    setUrl("q=foo&status=active&page=2");
    const defaults = { q: "", status: "", page: "1" };
    const { result, rerender } = renderHook(() => useUrlListState(defaults));

    setUrl("");
    rerender();

    expect(result.current[0]).toEqual({ q: "", status: "", page: "1" });
  });

  it("ignores URL params that are not part of the defaults", () => {
    setUrl("tab=history&q=foo");
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useUrlListState(defaults));
    expect(result.current[0]).toEqual({ q: "foo", page: "1" });
  });
});

describe("useListPageState", () => {
  it("derives search and page from state", () => {
    setUrl("q=hello&page=3");
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));
    expect(result.current.search).toBe("hello");
    expect(result.current.page).toBe(3);
    expect(result.current.state).toEqual({ q: "hello", page: "3" });
  });

  it("restores search, filter and page from the URL after a refresh", () => {
    setUrl("q=pump&status=done&page=2");
    const defaults = { q: "", status: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));

    expect(result.current.search).toBe("pump");
    expect(result.current.state.status).toBe("done");
    expect(result.current.page).toBe(2);
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it("setSearch updates q and resets page to 1", () => {
    setUrl("q=old&page=3");
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));

    act(() => {
      result.current.setSearch("newquery");
    });

    expect(result.current.search).toBe("newquery");
    expect(result.current.page).toBe(1);
  });

  it("setSearch writes q to the URL and drops the page param", () => {
    setUrl("q=old&page=3");
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));

    act(() => {
      result.current.setSearch("newquery");
    });

    expect(lastReplaceUrl()).toBe("/?q=newquery");
  });

  it("setPage updates page and writes it to the URL", () => {
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));

    act(() => {
      result.current.setPage(5);
    });

    expect(result.current.page).toBe(5);
    expect(lastReplaceUrl()).toBe("/?page=5");
  });

  it("truncates/rejects non-numeric and zero page values to 1", () => {
    setUrl("page=0");
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));
    expect(result.current.page).toBe(1);
  });

  it("setFilter updates a filter key, resets page to 1 and writes both to the URL", () => {
    setUrl("status=all&page=4");
    const defaults = { q: "", page: "1", status: "" };
    const { result } = renderHook(() => useListPageState(defaults));

    act(() => {
      result.current.setFilter("status", "active");
    });

    expect(result.current.state.status).toBe("active");
    expect(result.current.page).toBe(1);
    expect(lastReplaceUrl()).toBe("/?status=active");
  });

  it("falls back to page 1 for a non-numeric page param", () => {
    setUrl("page=abc");
    const defaults = { q: "", page: "1" };
    const { result } = renderHook(() => useListPageState(defaults));
    expect(result.current.page).toBe(1);
  });

  it("keeps the search term when a filter changes", () => {
    setUrl("q=pump&status=open&page=3");
    const defaults = { q: "", page: "1", status: "" };
    const { result } = renderHook(() => useListPageState(defaults));

    act(() => {
      result.current.setFilter("status", "done");
    });

    expect(result.current.search).toBe("pump");
    expect(result.current.page).toBe(1);
    expect(lastReplaceUrl()).toBe("/?q=pump&status=done");
  });

  it("drops the filter param when it returns to its default", () => {
    setUrl("q=pump&status=done&page=2");
    const defaults = { q: "", page: "1", status: "" };
    const { result } = renderHook(() => useListPageState(defaults));

    act(() => {
      result.current.setFilter("status", "");
    });

    expect(result.current.state.status).toBe("");
    expect(result.current.page).toBe(1);
    expect(lastReplaceUrl()).toBe("/?q=pump");
  });

  it("preserves unrelated params when a filter changes", () => {
    setUrl("tab=history&q=pump");
    const defaults = { q: "", page: "1", status: "" };
    const { result } = renderHook(() => useListPageState(defaults));

    act(() => {
      result.current.setFilter("status", "waiting");
    });

    expect(lastReplaceUrl()).toBe("/?tab=history&q=pump&status=waiting");
  });
});

describe("useUrlListState history", () => {
  it("follows a sequence of back and forward navigations", () => {
    const defaults = { q: "", status: "", page: "1" };
    setUrl("q=a&page=1");
    const { result, rerender } = renderHook(() => useUrlListState(defaults));
    expect(result.current[0]).toEqual({ q: "a", status: "", page: "1" });

    setUrl("q=b&page=3");
    rerender();
    expect(result.current[0]).toEqual({ q: "b", status: "", page: "3" });

    setUrl("q=c&status=open");
    rerender();
    expect(result.current[0]).toEqual({ q: "c", status: "open", page: "1" });

    // Back to the second entry, then back to the first.
    setUrl("q=b&page=3");
    rerender();
    expect(result.current[0]).toEqual({ q: "b", status: "", page: "3" });

    setUrl("q=a&page=1");
    rerender();
    expect(result.current[0]).toEqual({ q: "a", status: "", page: "1" });

    // Forward again into the filtered entry.
    setUrl("q=c&status=open");
    rerender();
    expect(result.current[0]).toEqual({ q: "c", status: "open", page: "1" });
  });

  it("does not write the URL when only the pathname changes", () => {
    setUrl("q=foo&page=2");
    const defaults = { q: "", page: "1" };
    const { result, rerender } = renderHook(() => useUrlListState(defaults));
    replaceMock.mockClear();

    mockPathname = "/asset_registry";
    rerender();

    expect(result.current[0]).toEqual({ q: "foo", page: "2" });
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it("keeps unrelated params untouched across back/forward", () => {
    setUrl("tab=history&q=first");
    const defaults = { q: "", page: "1" };
    const { result, rerender } = renderHook(() => useUrlListState(defaults));

    setUrl("tab=history&q=second&page=2");
    rerender();

    expect(result.current[0]).toEqual({ q: "second", page: "2" });
    expect(getSearchParams().get("tab")).toBe("history");
  });
});
