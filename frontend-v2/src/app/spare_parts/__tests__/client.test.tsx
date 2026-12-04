import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// ---- Mock next/navigation ----
const pushMock = jest.fn();
const replaceMock = jest.fn();
let mockPathname = "/spare_parts";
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
  apiJson: (...args: unknown[]) => apiJsonMock(...args),
}));

// ---- Mock useAuth ----
jest.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: { id: 1, username: "E01117", full_name: "Test Admin", role_id: 1, role_name: "Admin", group: null },
    loading: false,
    modulePerms: { spare_parts: { view: true, edit: true } },
    can: () => true,
    refresh: jest.fn(),
    logout: jest.fn(),
  }),
}));

// ---- Mock user-groups ----
jest.mock("@/config/user-groups", () => ({
  getUserGroup: () => null,
}));

import SparePartsListClient from "../client";

const SAMPLE_ROWS = [
  { id: 1, code: "SP-001", name: "Bearing 6204", category: "Bearing", unit: "อัน", stock_qty: 8, reserved_qty: 0, min_stock: 2, unit_price: 150 },
  { id: 2, code: "SP-002", name: "V-Belt A42", category: "Belt", unit: "เส้น", stock_qty: 1, reserved_qty: 0, min_stock: 5, unit_price: 320 },
  { id: 3, code: "SP-003", name: "Bearing 6205", category: "Bearing", unit: "อัน", stock_qty: 0, reserved_qty: 0, min_stock: 2, unit_price: 180 },
];

function lastReplaceUrl() {
  const calls = replaceMock.mock.calls;
  return calls.length ? (calls[calls.length - 1][0] as string) : undefined;
}

function setUrl(search: string) {
  mockSearch = search;
  cachedSearch = "__init__";
  cachedParams = null;
}

beforeEach(() => {
  pushMock.mockClear();
  replaceMock.mockClear();
  apiJsonMock.mockReset();
  mockPathname = "/spare_parts";
  mockSearch = "";
  cachedSearch = "__init__";
  cachedParams = null;
  apiJsonMock.mockResolvedValue(SAMPLE_ROWS);
});

describe("SparePartsListClient URL state", () => {
  it("renders rows after fetch", async () => {
    render(<SparePartsListClient />);

    await waitFor(() => {
      expect(screen.getAllByText("SP-001").length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText("Bearing 6204").length).toBeGreaterThan(0);
  });

  it("restores search and category filter from the URL", async () => {
    setUrl("q=bearing&category=Bearing");
    render(<SparePartsListClient />);

    await waitFor(() => {
      expect(screen.getAllByText("SP-001").length).toBeGreaterThan(0);
    });

    expect(screen.getByPlaceholderText(/ค้นหา/)).toHaveValue("bearing");
    expect(screen.getAllByText("SP-003").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("SP-002")).toHaveLength(0);
  });

  it("writes the search term to the URL while typing", async () => {
    const user = userEvent.setup();
    render(<SparePartsListClient />);

    await waitFor(() => {
      expect(screen.getAllByText("SP-001").length).toBeGreaterThan(0);
    });

    await user.type(screen.getByPlaceholderText(/ค้นหา/), "SP-002");

    await waitFor(() => {
      expect(lastReplaceUrl()).toBe("/spare_parts?q=SP-002");
    });
    expect(screen.queryAllByText("SP-001")).toHaveLength(0);
    expect(screen.getAllByText("SP-002").length).toBeGreaterThan(0);
  });

  it("pages through rows and writes the page to the URL", async () => {
    const user = userEvent.setup();
    apiJsonMock.mockResolvedValue(
      Array.from({ length: 12 }, (_, i) => ({
        ...SAMPLE_ROWS[0],
        id: i + 1,
        code: `SP-${String(i + 1).padStart(3, "0")}`,
        name: `Part ${i + 1}`,
      }))
    );
    render(<SparePartsListClient />);

    await waitFor(() => {
      expect(screen.getAllByText("SP-001").length).toBeGreaterThan(0);
    });
    expect(screen.queryAllByText("SP-011")).toHaveLength(0);

    const page2 = document.querySelectorAll(".ant-pagination-item-2");
    expect(page2.length).toBeGreaterThan(0);
    await user.click(page2[0].querySelector("a") as HTMLElement);

    await waitFor(() => {
      expect(lastReplaceUrl()).toBe("/spare_parts?page=2");
    });
    expect(screen.getAllByText("SP-011").length).toBeGreaterThan(0);
  });

  it("restores search on browser back/forward", async () => {
    setUrl("q=bearing");
    const { rerender } = render(<SparePartsListClient />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/ค้นหา/)).toHaveValue("bearing");
    });

    setUrl("q=belt");
    rerender(<SparePartsListClient />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/ค้นหา/)).toHaveValue("belt");
    });
    expect(screen.getAllByText("SP-002").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("SP-001")).toHaveLength(0);
  });
});
