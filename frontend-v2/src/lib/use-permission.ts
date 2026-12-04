"use client";

import { useAuth } from "@/lib/auth/auth-context";

/**
 * Whether the signed-in user may perform `action` on `module`.
 *
 * Pass an array when more than one action authorises the same screen — e.g.
 * a technician closes work orders with "complete" but never gets "edit".
 *
 * Pages only mount inside AuthGuard, which already blocks on the session
 * load, so this stays a plain boolean.
 */
export function usePermission(
  module: string,
  action: string | readonly string[]
): boolean {
  const { user, loading, can } = useAuth();
  if (loading || !user) return false;
  return typeof action === "string"
    ? can(module, action)
    : action.some((a) => can(module, a));
}
