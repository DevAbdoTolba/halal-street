export const NA = "غير متاح";

export function isNum(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (!isNum(value)) return NA;
  return new Intl.NumberFormat("ar-EG", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

export function formatInt(value: number | null | undefined): string {
  if (!isNum(value)) return NA;
  return new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 0 }).format(value);
}

export function formatEgp(value: number | null | undefined, digits = 2): string {
  if (!isNum(value)) return NA;
  return `${formatNumber(value, digits)} ج.م`;
}

export function formatPct(value: number | null | undefined, digits = 2): string {
  if (!isNum(value)) return NA;
  return `${formatNumber(value, digits)}٪`;
}

export function formatCompactEgp(value: number | null | undefined): string {
  if (!isNum(value)) return NA;
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${formatNumber(value / 1_000_000_000, 2)} مليار ج.م`;
  if (abs >= 1_000_000) return `${formatNumber(value / 1_000_000, 2)} مليون ج.م`;
  return formatEgp(value, 2);
}

export function statusLabel(status: string): string {
  if (status === "halal") return "حلال";
  if (status === "doubtful") return "مشتبه فيه";
  if (status === "haram") return "حرام";
  return status;
}

export function parsePositive(value: string): number | null {
  const text = String(value).replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 1776))
    .replace("٫", ".").replace(/[,٬]/g, "").trim();
  if (text === "") return null;
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}
