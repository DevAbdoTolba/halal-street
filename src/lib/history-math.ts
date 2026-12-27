import type { HistoryPoint } from "./types";

export const SERIES = [
  { id: "EGAL", egp: "EGAL_total_return", usd: "EGAL_total_return_usd", label: "EGAL", color: "#059669" },
  { id: "ORWE", egp: "ORWE_total_return", usd: "ORWE_total_return_usd", label: "ORWE", color: "#64748b" },
  { id: "ABUK", egp: "ABUK_total_return", usd: "ABUK_total_return_usd", label: "ABUK", color: "#334155" },
  { id: "GOLD", egp: "gold_usd_converted_to_egp", usd: "gold_usd", label: "عقود الذهب (مرجع فقط)", color: "#b45309" },
  { id: "SPX", egp: "sp500_price_converted_to_egp", usd: "sp500_price_usd", label: "S&P 500", color: "#475569" },
] as const;

export type ChartCurrency = "egp" | "usd";

export function seriesValue(point: HistoryPoint, seriesId: string, currency: ChartCurrency): number {
  const series = SERIES.find((item) => item.id === seriesId);
  if (!series) return 0;
  if (currency === "egp") {
    return point.growth_10000_egp[series.egp];
  }
  return point.growth_1000_usd[series.usd];
}

/** Deduct 2.5% at each calendar-year boundary, then let the remaining capital follow the verified growth path. */
export function applyAnnualZakat(points: HistoryPoint[], seriesId: string, currency: ChartCurrency): number[] {
  let factor = 1;
  let previousYear = points[0]?.date.slice(0, 4) ?? "";
  return points.map((point, index) => {
    const year = point.date.slice(0, 4);
    if (index > 0 && year !== previousYear) {
      factor *= 0.975;
    }
    previousYear = year;
    return seriesValue(point, seriesId, currency) * factor;
  });
}

export function cagr(start: number, end: number, years: number): number | null {
  if (!(start > 0) || !(end > 0) || !(years > 0)) return null;
  return (Math.pow(end / start, 1 / years) - 1) * 100;
}

// One initial contribution. Drawdown uses only monthly closes visible so far.
export function replay(values: number[], principal: number, months: number, feePct = 0, inflation = 0) {
  if (values.length < 2 || values.some(v => !Number.isFinite(v) || v <= 0) ||
      !Number.isFinite(principal) || principal <= 0 || !Number.isInteger(months) || months < 0 || months >= values.length ||
      !(feePct >= 0 && feePct < 100) || !Number.isFinite(inflation) || inflation < 0) return null;
  const paid = principal * (1 - feePct / 100);
  const line = values.map(v => paid * (v / values[0]));
  let peak = paid, drawdown = 0, low = paid;
  for (const n of line.slice(0, months + 1)) {
    low = Math.min(low,n);
    peak = Math.max(peak,n);
    drawdown = Math.max(drawdown, 100 * (1 - n / peak));
  }
  const amount = line[months];
  return { line, amount, low, drawdown, real: amount / (1 + inflation / 100) ** (months / 12) };
}
