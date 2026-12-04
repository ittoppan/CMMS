"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { apiJson, resetCsrfToken } from "@/lib/api";
import { getUserGroup, type UserGroup } from "@/config/user-groups";
import { MENU_MODULES } from "@/config/menu";

export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  role_id: number;
  role_name: string;
  group: UserGroup;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  modulePerms: Record<string, Record<string, boolean>>;
  menuPermission: Record<string, number> | null;
  bottomNav: string[];
  can: (module: string | null, action: string) => boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function useCan(module: string | null, action: string): boolean {
  const { can } = useAuth();
  return can(module, action);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [modulePerms, setModulePerms] = useState<
    Record<string, Record<string, boolean>>
  >({});
  const [menuPermission, setMenuPermission] = useState<Record<
    string,
    number
  > | null>(null);
  const [bottomNav, setBottomNav] = useState<string[]>([]);

  const fetchMe = useCallback(async () => {
    setLoading(true);
    try {
      const profile: any = await apiJson("/api/v1/profile.php");
      const u = profile?.user;
      if (!u) throw new Error("no user");

      let menuData: any = null;
      try {
        // `user=1` is a sentinel: backend resolves the real identity from the
        // session cookie (see menu_permissions.php `wantsUser` handling), so the
        // value itself is not a user id.
        menuData = await apiJson("/api/v1/menu_permissions.php?user=1");
      } catch {
        menuData = null;
      }

      // profile.php คืน role เป็นชื่อ role (string) ไม่ใช่ role_id
      // จึงใช้ role_id/role_name จาก menu_permissions.php ที่ resolve ตาม session
      const roleId = Number(menuData?.user?.role_id ?? 0);
      const roleName = String(menuData?.user?.role_name ?? "");

      // fetch module permissions for menu modules
      const perms: Record<string, Record<string, boolean>> = {};
      await Promise.all(
        MENU_MODULES.map(async (m) => {
          try {
            const r: any = await apiJson(
              `/api/v1/my_permissions.php?module=${m}`
            );
            perms[m] = r?.actions || {};
          } catch {
            perms[m] = {};
          }
        })
      );

      setUser({
        id: Number(u.id),
        username: String(u.username ?? ""),
        full_name: String(u.full_name ?? ""),
        role_id: roleId,
        role_name: roleName,
        group: getUserGroup(roleId, roleName),
      });
      setModulePerms(perms);
      setMenuPermission(menuData?.permission ?? null);
      setBottomNav(Array.isArray(menuData?.bottom_nav) ? menuData.bottom_nav : []);
    } catch (e) {
      setUser(null);
      setModulePerms({});
      setMenuPermission(null);
      setBottomNav([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const can = useCallback(
    (module: string | null, action: string) => {
      if (!user) return false;
      if (module == null) return true;
      const actions = modulePerms[module];
      if (!actions) return false;
      return actions[action] === true;
    },
    [user, modulePerms]
  );

  const logout = useCallback(async () => {
    resetCsrfToken();
    try {
      await fetch("/logout.php", { credentials: "include", cache: "no-store" });
    } catch {
      /* ignore */
    }
    setUser(null);
    setModulePerms({});
    setMenuPermission(null);
    setBottomNav([]);
    router.replace("/login");
  }, [router]);

  const value: AuthContextValue = {
    user,
    loading,
    modulePerms,
    menuPermission,
    bottomNav,
    can,
    refresh: fetchMe,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
