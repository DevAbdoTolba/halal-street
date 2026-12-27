import type { PaperPayload } from "./paper";
import type { Stock } from "./types";

export type Side = "buy" | "sell";

export function quantity(value: string) {
  const normalized = value
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776));
  if (!/^\d+$/.test(normalized)) return 0;
  const n = Number(normalized);
  return Number.isSafeInteger(n) && n <= 1e9 ? n : 0;
}

export function accountValue(account: PaperPayload, stocks: Map<string, Stock>) {
  let market = 0;
  let cost = 0;
  for (const p of account.positions) {
    const price = stocks.get(p.ticker)?.financials.price_egp;
    if (price == null || !(price > 0)) return null;
    market += price * p.shares;
    cost += p.avg_buy_price * p.shares;
  }
  return { market, profit: market - cost, total: account.cash_egp + market };
}

export function previewOrder(
  cash: number,
  total: number | null,
  held: number,
  price: number,
  qty: number,
  side: Side,
) {
  const buying = side === "buy";
  // Match the server's tolerance at the exact cash limit.
  const max = price > 0 ? Math.min(1e9, Math.floor(buying ? (cash + 1e-8) / price : held)) : 0;
  const valid = Number.isSafeInteger(qty) && qty > 0 && qty <= max;
  const amount = price * qty;
  const delta = buying ? qty : -qty;
  const after = Math.max(0, cash - delta * price);
  const shares = held + delta;
  const value = shares * price;
  const weight = total && total > 0 ? (value / total) * 100 : null;
  return { max, valid, amount, after, shares, value, weight };
}
