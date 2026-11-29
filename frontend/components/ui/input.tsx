"use client";

import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/**
 * Input — field มาตรฐาน: label เสมอ + error (aria-invalid/aria-describedby) + focus ring
 * ความสูง 40px (กัน iOS zoom ต้อง font ≥16px — ใช้ text-base บน mobile)
 */
export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  /** show red asterisk after the label */
  required?: boolean;
  error?: string;
  hint?: string;
  isLabelHidden?: boolean;
  inputSize?: "sm" | "md" | "lg";
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, required, error, hint, isLabelHidden, id, inputSize = "md", ...props }, ref) => {
    const ariaRequiredProp = (props as { "aria-required"?: boolean | string })["aria-required"];
    const isRequired = required || ariaRequiredProp === true || ariaRequiredProp === "true";
    const autoId = useId();
    const inputId = id || autoId;
    const errorId = error ? `${inputId}-error` : undefined;
    const hintId = hint ? `${inputId}-hint` : undefined;

    const sizeClasses = {
      sm: "h-8 px-2 text-sm",
      md: "h-10 px-3 text-base",
      lg: "h-12 px-4 text-base",
    };

    return (
      <div className="flex w-full flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className={cn(
              "text-sm font-medium text-[var(--cmms-text-primary)]",
              isLabelHidden && "sr-only"
            )}
          >
            {label}
            {isRequired && <span className="text-destructive" aria-hidden="true"> *</span>}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={!!error || undefined}
          aria-required={isRequired || undefined}
          aria-describedby={[errorId, hintId].filter(Boolean).join(" ") || undefined}
          autoComplete={props.autoComplete ?? (props.type === "email" ? "email" : props.type === "tel" ? "tel" : props.type === "url" ? "url" : props.type === "password" ? "current-password" : "off")}
          className={cn(
            "w-full rounded-[var(--cmms-radius-sm)] border bg-[var(--cmms-bg-card)] text-[var(--cmms-text-primary)] placeholder:text-[var(--cmms-text-muted)] transition-[border-color,box-shadow] duration-[var(--cmms-transition)] focus-visible:outline-none focus-visible:border-[var(--cmms-border-focus)] focus-visible:shadow-[var(--cmms-shadow-focus)] disabled:cursor-not-allowed disabled:opacity-50",
            sizeClasses[inputSize],
            error ? "border-[var(--cmms-danger)]" : "border-[var(--cmms-border)]",
            className
          )}
          {...props}
        />
        {error && (
          <p id={errorId} role="alert" className="text-xs font-medium text-[var(--cmms-danger)]">
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={hintId} className="text-xs text-[var(--cmms-text-muted)]">
            {hint}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";

export { Input };