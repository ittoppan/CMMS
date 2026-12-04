"use client";

import { useAuth } from "@/lib/auth/auth-context";

/**
 * Resolves a single module permission for the current session.
 *
 * "pending" covers both the initial auth load and the moment before
 * AuthGuard redirects a signed-out visitor, so pages can render nothing
 * instead of flashing an access-denied screen.
 */
export type PermissionState = "pending" | "granted" | "denied";

export function usePermission(module: string, action: string): PermissionState {
  const { user, loading, can } = useAuth();

  if (loading || !user) return "pending";
  return can(module, action) ? "granted" : "denied";
}
