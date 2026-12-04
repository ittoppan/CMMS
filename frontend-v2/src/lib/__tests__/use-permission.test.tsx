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
  it("is pending while the session is loading", () => {
    const { result } = renderHook(() => usePermission("repair", "edit"));
    expect(result.current).toBe("pending");
  });

  it("stays pending for a signed-out visitor", () => {
    mockAuthState = { user: null, loading: false, can: () => true };
    const { result } = renderHook(() => usePermission("repair", "edit"));
    expect(result.current).toBe("pending");
  });

  it("is granted when the module action is allowed", () => {
    const can = jest.fn(() => true);
    mockAuthState = { user: USER, loading: false, can };
    const { result } = renderHook(() => usePermission("repair", "edit"));
    expect(result.current).toBe("granted");
    expect(can).toHaveBeenCalledWith("repair", "edit");
  });

  it("is denied when the module action is missing", () => {
    mockAuthState = { user: USER, loading: false, can: () => false };
    const { result } = renderHook(() => usePermission("asset_registry", "view"));
    expect(result.current).toBe("denied");
  });
});
