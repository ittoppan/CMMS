import { renderHook } from "@testing-library/react";

let mockAuthState: {
  user: { id: number } | null;
  loading: boolean;
  can: (module: string, action: string) => boolean;
} = { user: null, loading: true, can: () => false };

jest.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => mockAuthState,
}));

import { usePermission } from "@/lib/use-permission";

const USER = { id: 1 };

beforeEach(() => {
  mockAuthState = { user: null, loading: true, can: () => false };
});

describe("usePermission", () => {
  it("is false while the session is loading", () => {
    const { result } = renderHook(() => usePermission("repair", "edit"));
    expect(result.current).toBe(false);
  });

  it("is false for a signed-out visitor", () => {
    mockAuthState = { user: null, loading: false, can: () => true };
    const { result } = renderHook(() => usePermission("repair", "edit"));
    expect(result.current).toBe(false);
  });

  it("is true when the module action is allowed", () => {
    const can = jest.fn(() => true);
    mockAuthState = { user: USER, loading: false, can };
    const { result } = renderHook(() => usePermission("repair", "edit"));
    expect(result.current).toBe(true);
    expect(can).toHaveBeenCalledWith("repair", "edit");
  });

  it("accepts any action from a list", () => {
    const can = jest.fn((_m: string, a: string) => a === "complete");
    mockAuthState = { user: USER, loading: false, can };
    const { result } = renderHook(() =>
      usePermission("repair", ["edit", "complete"])
    );
    expect(result.current).toBe(true);
  });

  it("is false when no listed action is allowed", () => {
    mockAuthState = { user: USER, loading: false, can: () => false };
    const { result } = renderHook(() =>
      usePermission("repair", ["edit", "complete"])
    );
    expect(result.current).toBe(false);
  });

  it("is false when the module action is missing", () => {
    mockAuthState = { user: USER, loading: false, can: () => false };
    const { result } = renderHook(() => usePermission("asset_registry", "view"));
    expect(result.current).toBe(false);
  });
});
