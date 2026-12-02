"use client";

import { cn } from "@/lib/cn";

interface BorderBeamProps {
  size?: number;
  duration?: number;
  colorFrom?: string;
  colorTo?: string;
  className?: string;
}

export function BorderBeam({
  size = 200,
  duration = 15,
  colorFrom = "#ffaa40",
  colorTo = "#9c40ff",
  className,
}: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("cmms-border-beam pointer-events-none absolute inset-0 rounded-[inherit]", className)}
      style={{
        border: "1px solid transparent",
        background: `linear-gradient(var(--background, #fff), var(--background, #fff)) padding-box, conic-gradient(from 0deg, transparent 0%, ${colorFrom} 20%, ${colorTo} 40%, transparent 60%) border-box`,
        WebkitMask:
          "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
        mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
        WebkitMaskComposite: "xor",
        maskComposite: "exclude",
        padding: "1px",
        animation: `border-beam-spin ${duration}s linear infinite`,
      }}
    />
  );
}

export default BorderBeam;
