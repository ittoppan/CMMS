/** Shared display formatting helpers. */

/** Renders an ISO/SQL datetime as `YYYY-MM-DD HH:mm` without timezone math. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "-";
  const text = String(value)
    .replace("T", " ")
    .replace(/\.\d+/, "")
    .replace(/Z$/, "");
  return text.slice(0, 16);
}

export function formatMoney(value: unknown): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "-";
  return n.toLocaleString("th-TH", { maximumFractionDigits: 2 });
}
