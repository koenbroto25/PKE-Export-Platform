export function finiteNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatNumber(value: unknown, maximumFractionDigits = 2): string {
  const parsed = finiteNumber(value);
  if (parsed === null) return "—";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits }).format(parsed);
}

export function formatCurrencyIDR(value: unknown): string {
  const parsed = finiteNumber(value);
  if (parsed === null) return "—";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(parsed);
}

export function formatDateTime(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  const parsed = value instanceof Date
    ? value
    : typeof value === "number"
      ? new Date(value)
      : new Date(String(value));
  if (!Number.isFinite(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}
