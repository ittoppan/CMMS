"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { loginPathForErrorCode, responseErrorCode } from "./session";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

let csrfTokenPromise: Promise<string> | null = null;

export function getCsrfToken(): Promise<string> {
  if (!csrfTokenPromise) {
    csrfTokenPromise = fetch("/api/v1/csrf.php", {
      credentials: "include",
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => (typeof j?.csrf_token === "string" ? j.csrf_token : ""))
      .catch(() => "");
  }
  return csrfTokenPromise;
}

export function resetCsrfToken(): void {
  csrfTokenPromise = null;
}

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

type ApiFetchInit = RequestInit;

export async function apiFetch(url: string, init?: ApiFetchInit): Promise<Response> {
  const method = (init?.method || "GET").toUpperCase();
  const headers = new Headers(init?.headers);

  if (MUTATION_METHODS.has(method)) {
    const token = await getCsrfToken();
    if (token) headers.set("X-CSRF-Token", token);
  }

  const res = await fetch(url, { ...init, headers, credentials: "include" });

  if (res.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    const code = await responseErrorCode(res);
    if (!url.includes("logout")) {
      resetCsrfToken();
      try {
        await fetch("/logout.php", { credentials: "same-origin", cache: "no-store" });
      } catch {
        /* ignore */
      }
    }
    window.location.assign(loginPathForErrorCode(code));
  }

  return res;
}

export async function apiJson<T = unknown>(url: string, init?: ApiFetchInit): Promise<T> {
  const res = await apiFetch(url, init);
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON response */
  }
  if (!res.ok) {
    const msg =
      (data && (data.error || data.message)) ||
      (typeof data === "string" ? data : "") ||
      `HTTP ${res.status}`;
    throw new ApiError(String(msg), res.status);
  }
  return data as T;
}

export function useApiQuery<T = unknown>(
  queryKey: readonly unknown[],
  url: string,
  options?: Omit<UseQueryOptions<T, ApiError>, "queryKey" | "queryFn">
) {
  return useQuery<T, ApiError>({
    queryKey,
    queryFn: () => apiJson<T>(url),
    ...options,
  });
}