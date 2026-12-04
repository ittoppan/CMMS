"use client";

import type { FormInstance } from "antd";
import { useEffect } from "react";

export function useUnsavedChangesGuard(form: FormInstance, submitting = false) {
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (submitting) return;
      if (!form.isFieldsTouched()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [form, submitting]);
}
