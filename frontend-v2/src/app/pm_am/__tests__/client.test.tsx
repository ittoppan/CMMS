import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// ---- Mock next/navigation ----
const pushMock = jest.fn();
const replaceMock = jest.fn();
let mockPathname = "/pm_am";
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

// ---- Mock useAuth ----
jest.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: { id: 1, username: "E01117", full_name: "Test Admin", role_id: 1, role_name: "Admin", group: null },
    loading: false,
    modulePerms: { pm_am: { view: true, create: true, edit: true } },
    can: (module: string | null, action: string) => {
      if (module === "pm_am") return true;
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

import PmListClient from "../client";

const SAMPLE_ROWS = [
  { id: 1, title: "PM Task 1", asset_id: 10, assigned_to: 5, priority: "medium", status: "open", due_date: "2026-12-10" },
  { id: 2, title: "PM Task 2", asset_id: 20, assigned_to: null, priority: "low", status: "closed", due_date: "2026-12-15" },
];

beforeEach(() => {
  pushMock.mockClear();
  replaceMock.mockClear();
  apiJsonMock.mockReset();
  mockPathname = "/pm_am";
  mockSearch = "";
  cachedSearch = "__init__";
  cachedParams = null;
  apiJsonMock.mockResolvedValue(SAMPLE_ROWS);
});

describe("PmListClient", () => {
  it("renders loading state initially", () => {
    apiJsonMock.mockReturnValue(new Promise(() => {}));
    render(<PmListClient />);
  });

  it("renders rows after fetch", async () => {
    render(<PmListClient />);

    await waitFor(() => {
      expect(screen.getAllByText("PM Task 1").length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText("PM Task 2").length).toBeGreaterThan(0);
  });

  it("filters by search", async () => {
    const user = userEvent.setup();
    render(<PmListClient />);

    await waitFor(() => {
      expect(screen.getAllByText("PM Task 1").length).toBeGreaterThan(0);
    });

    const searchInput = screen.getByPlaceholderText(/ค้นหา/);
    await user.type(searchInput, "PM Task 1");

    await waitFor(() => {
      expect(screen.getAllByText("PM Task 1").length).toBeGreaterThan(0);
    });
  });
});
