"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

interface NumberTickerProps {
  value: number;
  duration?: number;
  className?: string;
  decimalPlaces?: number;
}

export function NumberTicker({
  value,
  duration = 1200,
  className,
  decimalPlaces = 0,
}: NumberTickerProps) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const to = Number(value) || 0;
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      setDisplay(current);
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <span className={cn("tabular-nums", className)}>
      {display.toFixed(decimalPlaces)}
    </span>
  );
}

export default NumberTicker;
