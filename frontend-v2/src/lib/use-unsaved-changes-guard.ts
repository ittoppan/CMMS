"use client";

import type { FormInstance } from "antd";
import { useEffect } from "react";

// Lightweight global registry of active unsaved-changes guards. Next.js App Router
// has no built-in navigation blocker, so callers (sidebar, links) can check this
// before performing an in-app route change.
const guards = new Set<() => boolean>();

export const UNSAVED_CHANGES_MESSAGE =
  "คุณมีการเปลี่ยนแปลงที่ยังไม่บันทึก ต้องการออกจากหน้านี้หรือไม่?";

export function hasUnsavedChanges(): boolean {
  for (const check of guards) {
    if (check()) return true;
  }
  return false;
}

export function useUnsavedChangesGuard(form: FormInstance, submitting = false) {
  useEffect(() => {
    const check = () => !submitting && Boolean(form?.isFieldsTouched?.());
    guards.add(check);

    const beforeUnloadHandler = (event: BeforeUnloadEvent) => {
      if (!check()) return;
      event.preventDefault();
      event.returnValue = "";
    };

    const clickHandler = (event: MouseEvent) => {
      if (!hasUnsavedChanges()) return;
      const target = event.target as Element | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("javascript:") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:")
      ) {
        return;
      }

      // Let external links / downloads proceed without our confirmation.
      if (anchor.hasAttribute("download")) return;
      if (/^https?:\/\//i.test(href)) {
        try {
          const url = new URL(href, window.location.href);
          if (url.origin !== window.location.origin) return;
        } catch {
          return;
        }
      }

      if (!window.confirm(UNSAVED_CHANGES_MESSAGE)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", beforeUnloadHandler);
    document.addEventListener("click", clickHandler, true);

    return () => {
      guards.delete(check);
      window.removeEventListener("beforeunload", beforeUnloadHandler);
      document.removeEventListener("click", clickHandler, true);
    };
  }, [form, submitting]);
}
