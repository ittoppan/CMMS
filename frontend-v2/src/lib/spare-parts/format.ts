export const TX_TYPE_LABEL: Record<string, string> = {
  receipt: "รับเข้า",
  withdrawal: "เบิกจ่าย",
  return: "คืน",
  scrap: "ตัดจำหน่าย",
  adjustment: "ปรับยอด",
};

export function txTypeLabel(type: string | null | undefined): string {
  if (!type) return "-";
  return TX_TYPE_LABEL[type] ?? type;
}

export type StockStatusKey = "out" | "low" | "ok";

export interface StockStatus {
  key: StockStatusKey;
  label: string;
  color: string;
}

/** Mirrors SparePartsService::buildFilters stock_status buckets. */
export function stockStatus(
  stockQty: number | null | undefined,
  minStock: number | null | undefined
): StockStatus {
  const stock = Number(stockQty ?? 0);
  const min = Number(minStock ?? 0);
  if (stock <= 0) return { key: "out", label: "หมดสต็อก", color: "red" };
  if (stock <= min) return { key: "low", label: "สต็อกต่ำ", color: "orange" };
  return { key: "ok", label: "ปกติ", color: "green" };
}

export function availableQty(
  stockQty: number | null | undefined,
  reservedQty: number | null | undefined
): number {
  return Math.max(0, Number(stockQty ?? 0) - Number(reservedQty ?? 0));
}
