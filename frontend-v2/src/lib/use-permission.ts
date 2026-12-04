"use client";

import { useAuth } from "@/lib/auth/auth-context";

/**
 * Whether the signed-in user may perform `action` on `module`.
 *
 * Pages only mount inside AuthGuard, which already blocks on the session
 * load, so this stays a plain boolean instead of a third "pending" state
 * every page would have to branch on.
 */
export function usePermission(module: string, action: string): boolean {
  const { user, loading, can } = useAuth();
  return !loading && !!user && can(module, action);
}
