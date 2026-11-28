"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { liffAuthHeaders } from "./liff-session";
import { loginPathForErrorCode, responseErrorCode } from "./session";

/**
 * lib/api.ts — central API client (Phase 0.7)
 *
 * - apiFetch: fetch wrapper เดียวทั้งระบบ
 *   - credentials: "include" (PHP session cookie)
 *   - POST/PUT/DELETE: เพิ่ม header X-CSRF-Token อัตโนมัติ (จาก /api/v1/csrf.php)
 *   - แนบ X-LIFF-Id-Token ให้เฉพาะ endpoint ที่ต้องรู้ตัวตนผู้ใช้ LINE (ดู LIFF_ENDPOINTS)
 *     หรือเมื่อผู้เรียกขอผ่าน options.liff / init.liff อย่างชัดเจน — ไม่ส่ง token ไป endpoint อื่น
 *   - normalize error → ApiError (message จาก JSON error ของ backend)
 * - useApiQuery: react-query hook สำหรับ GET
 *
 * หมายเหตุ: ยังไม่บังคับใช้ทุกหน้า (migration ค่อย ๆ ย้าย) — หน้าใหม่ใช้ตัวนี้
 */

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

let csrfTokenPromise: Promise<string> | null = null;

/** ดึง CSRF token ของ session (cache 1 ครั้งต่อ session) */
export function getCsrfToken(): Promise<string> {
  if (!csrfTokenPromise) {
    csrfTokenPromise = fetch("/api/v1/csrf.php", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => (typeof j?.csrf_token === "string" ? j.csrf_token : ""))
      .catch(() => "");
  }
  return csrfTokenPromise;
}

/** reset cache (เช่นหลัง logout/login) */
export function resetCsrfToken(): void {
  csrfTokenPromise = null;
}

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// endpoint ที่ต้องใช้ LIFF ID token เพื่อยืนยันตัวตนผู้ใช้ LINE (ฝั่งเซิร์ฟเวอร์ตรวจกับ LINE)
// นอกเหนือจากรายการนี้จะไม่แนบ token โดยอัตโนมัติ เพื่อไม่ส่ง token ไปยัง endpoint ที่ไม่จำเป็น
const LIFF_ENDPOINTS = new Set([
  "asset_hub.php",
  "departments.php",
  "line_register.php",
  "menu_permissions.php",
  "my_repairs.php",
  "repair.php",
]);

function endpointNeedsLiff(url: string): boolean {
  try {
    const path = url.split("?")[0].split("#")[0];
    const name = path.substring(path.lastIndexOf("/") + 1);
    return LIFF_ENDPOINTS.has(name);
  } catch {
    return false;
  }
}

type ApiFetchInit = RequestInit & { liff?: boolean };

export type ApiFetchOptions = { liff?: boolean };

/**
 * fetch wrapper กลาง — ใช้แทน fetch() ตรง ๆ ในหน้าใหม่/component ใหม่
 */
export async function apiFetch(
  url: string,
  init?: ApiFetchInit,
  options?: ApiFetchOptions
): Promise<Response> {
  const method = (init?.method || "GET").toUpperCase();
  const headers = new Headers(init?.headers);

  const wantsLiff = options?.liff ?? init?.liff ?? endpointNeedsLiff(url);
  if (wantsLiff) {
    const liffHeaders = liffAuthHeaders();
    for (const [key, value] of Object.entries(liffHeaders)) {
      if (!headers.has(key)) headers.set(key, value);
    }
  }

  if (MUTATION_METHODS.has(method)) {
    const token = await getCsrfToken();
    if (token) headers.set("X-CSRF-Token", token);
  }

  // ไม่ส่ง property liff ต่อไปยัง fetch
  const { liff: _liff, ...restInit } = (init ?? {}) as ApiFetchInit;
  const res = await fetch(url, { ...restInit, headers, credentials: "include" });
  // 401 → พาไปหน้า login (central handling) — รักษาเหตุผล SESSION_EXPIRED ไว้ให้หน้า login แสดง
  if (res.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    const code = await responseErrorCode(res);
    // ล้าง PHP session ก่อน (เหมือนปุ่ม logout) — ใช้ fetch ดิบกัน recursion
    if (!url.includes("logout")) {
      try { await fetch("/logout.php", { credentials: "same-origin", cache: "no-store" }); } catch { /* ignore */ }
    }
    window.location.assign(loginPathForErrorCode(code));
  }
  return res;
}

/** fetch + parse JSON + normalize error (throw ApiError) */
export async function apiJson<T = unknown>(url: string, init?: ApiFetchInit, options?: ApiFetchOptions): Promise<T> {
  const res = await apiFetch(url, init, options);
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

/**
 * react-query hook สำหรับ GET — ใช้ในหน้าใหม่
 * ตัวอย่าง: const { data, isLoading, error } = useApiQuery<RepairItem[]>(["repair"], "/api/v1/repair.php");
 */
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