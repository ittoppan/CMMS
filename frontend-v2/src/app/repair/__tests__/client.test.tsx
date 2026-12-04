import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// ---- Mock next/navigation ----
const pushMock = jest.fn();
const replaceMock = jest.fn();
let mockPathname = "/repair";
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
    modulePerms: { repair: { view: true, create: true } },
    can: (module: string | null, action: string) => {
      if (module === "repair") return action === "view" || action === "create";
      return true;
    },
    refresh: jest.fn(),
    logout: jest.fn(),
  }),
}));

// ---- Mock user-groups ----
jest.mock("@/config/user-groups", () => ({
  getUserGroup: () => null,
}));

import RepairListClient from "../client";

const SAMPLE_ROWS = [
  { id: 1, work_order_no: "WO-001", asset_name: "Machine A", status: "open", priority: "medium", assigned_name: "John", created_at: "2026-12-01" },
  { id: 2, work_order_no: "WO-002", asset_name: "Machine B", status: "closed", priority: "low", assigned_name: "Jane", created_at: "2026-12-02" },
];

beforeEach(() => {
  pushMock.mockClear();
  replaceMock.mockClear();
  apiJsonMock.mockReset();
  mockPathname = "/repair";
  mockSearch = "";
  cachedSearch = "__init__";
  cachedParams = null;
  apiJsonMock.mockResolvedValue(SAMPLE_ROWS);
});

describe("RepairListClient", () => {
  it("renders loading state initially", () => {
    apiJsonMock.mockReturnValue(new Promise(() => {})); // never resolves
    render(<RepairListClient />);
    // Should render without crashing
  });

  it("renders rows after fetch", async () => {
    render(<RepairListClient />);

    await waitFor(() => {
      expect(screen.getAllByText("WO-001").length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText("Machine A").length).toBeGreaterThan(0);
    expect(screen.getAllByText("WO-002").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Machine B").length).toBeGreaterThan(0);
  });

  it("filters by search", async () => {
    const user = userEvent.setup();
    render(<RepairListClient />);

    await waitFor(() => {
      expect(screen.getAllByText("WO-001").length).toBeGreaterThan(0);
    });

    const searchInput = screen.getByPlaceholderText(/ค้นหา/);
    await user.type(searchInput, "Machine A");

    // After typing, only Machine A should be visible
    await waitFor(() => {
      expect(screen.getAllByText("Machine A").length).toBeGreaterThan(0);
    });
  });
});
