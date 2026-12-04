"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";

/**
 * Guards a page by module permission. If the logged-in user lacks the
 * "view" permission for the given module, redirects to /forbidden.
 * Preserves AuthGuard behavior (login/logout handling stays in AuthGuard).
 */
export function useModuleGuard(module: string): { allowed: boolean } {
  const { user, loading, can } = useAuth();
  const router = useRouter();

  const allowed = !loading && !!user && can(module, "view");

  useEffect(() => {
    if (loading) return;
    if (!user) return; // AuthGuard handles unauthenticated
    if (!can(module, "view")) {
      router.replace("/forbidden");
    }
  }, [loading, user, module, can, router]);

  return { allowed };
}
