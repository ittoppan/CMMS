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

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [modulePerms, setModulePerms] = useState<
    Record<string, Record<string, boolean>>
  >({});

  const fetchMe = useCallback(async () => {
    setLoading(true);
    try {
      const profile: any = await apiJson("/api/v1/profile.php");
      const u = profile?.user;
      if (!u) throw new Error("no user");

      let menuData: any = null;
      try {
        menuData = await apiJson("/api/v1/menu_permissions.php?user=1");
      } catch {
        menuData = null;
      }

      const roleId = Number(menuData?.user?.role_id ?? 0);
      const roleName = String(menuData?.user?.role_name ?? "");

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
    } catch (e) {
      setUser(null);
      setModulePerms({});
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
    router.replace("/login");
  }, [router]);

  const value: AuthContextValue = {
    user,
    loading,
    modulePerms,
    can,
    refresh: fetchMe,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}