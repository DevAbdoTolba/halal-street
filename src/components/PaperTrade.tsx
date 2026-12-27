"use client";

import { useEffect, useMemo, useState } from "react";
import { track } from "@/lib/analytics-client";
import { formatEgp, formatNumber, NA, parsePositive } from "@/lib/format";
import type { Stock } from "@/lib/types";

type PaperPayload = {
  cash_egp: number;
  positions: Array<{ ticker: string; shares: number; avg_buy_price: number }>;
  trades: Array<{ id: string; ticker: string; side: "buy" | "sell"; shares: number; price_egp: number; created_at: string }>;
};

export function PaperTrade({ stocks }: { stocks: Stock[] }) {
  const halal = useMemo(() => stocks.filter((stock) => stock.shariah_status === "halal"), [stocks]);
  const byTicker = useMemo(() => new Map(stocks.map((stock) => [stock.ticker, stock])), [stocks]);
  const [paper, setPaper] = useState<PaperPayload | null>(null);
  const [error, setError] = useState("");
  const [ticker, setTicker] = useState(halal[0]?.ticker ?? "");
  const [shares, setShares] = useState("10");
  const [side, setSide] = useState<"buy" | "sell">("buy");

  async function load() {
    const res = await fetch("/api/paper");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "تعذر تحميل التداول التدريبي");
      return;
    }
    setPaper(data);
    setError("");
  }

  useEffect(() => {
    void load();
  }, []);

  async function submit() {
    const qty = parsePositive(shares);
    if (!ticker || !qty) return;
    const res = await fetch("/api/paper", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ticker, side, shares: qty }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "تعذر تنفيذ الصفقة");
      return;
    }
    setPaper(data);
    setError("");
    track("paper_trade", { side, ticker });
  }

  const positions = paper?.positions ?? [];
  const market = positions.reduce((sum, position) => {
    const price = byTicker.get(position.ticker)?.financials.price_egp;
    return price == null ? sum : sum + position.shares * price;
  }, 0);
  const cost = positions.reduce((sum, position) => sum + position.shares * position.avg_buy_price, 0);
  const cash = paper?.cash_egp ?? 100000;
  const equity = cash + market;

  return (
    <div className="stack">
      <div className="summary-strip">
        <span>النقد<strong>{formatEgp(cash)}</strong></span>
        <span>الأسهم<strong>{formatEgp(market)}</strong></span>
        <span>الإجمالي<strong>{formatEgp(equity)}</strong></span>
        <span>الربح/الخسارة<strong>{formatEgp(market - cost)}</strong></span>
      </div>
      <p className="hint">رصيد افتراضي يبدأ من 100,000 ج.م. التنفيذ على سعر الإقفال الموثق، وللأسهم المصنفة حلال فقط.</p>
      {error && <p className="error">{error}</p>}
      <div className="form-grid">
        <label>
          السهم الحلال
          <select value={ticker} onChange={(e) => setTicker(e.target.value)}>
            {halal.map((stock) => (
              <option key={stock.ticker} value={stock.ticker}>
                {stock.ticker} — {stock.name_ar}
              </option>
            ))}
          </select>
        </label>
        <label>
          الكمية
          <input value={shares} onChange={(e) => setShares(e.target.value)} inputMode="decimal" />
        </label>
        <label>
          العملية
          <select value={side} onChange={(e) => setSide(e.target.value as "buy" | "sell")}>
            <option value="buy">شراء</option>
            <option value="sell">بيع</option>
          </select>
        </label>
        <div className="actions">
          <button className="primary" type="button" onClick={() => void submit()}>
            تنفيذ
          </button>
          <button
            className="quiet"
            type="button"
            onClick={() =>
              void fetch("/api/paper", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "reset" }),
              })
                .then((res) => res.json())
                .then((data) => setPaper(data))
            }
          >
            إعادة الرصيد
          </button>
        </div>
      </div>
      <div className="table-shell" style={{ maxHeight: "none" }}>
        <table>
          <thead>
            <tr>
              <th>السهم</th>
              <th className="num">الكمية</th>
              <th className="num">المتوسط</th>
              <th className="num">السعر</th>
              <th className="num">القيمة</th>
            </tr>
          </thead>
          <tbody>
            {positions.length === 0 && (
              <tr>
                <td colSpan={5}>لا توجد حيازات تدريبية.</td>
              </tr>
            )}
            {positions.map((position) => {
              const price = byTicker.get(position.ticker)?.financials.price_egp ?? null;
              return (
                <tr key={position.ticker}>
                  <td>{position.ticker}</td>
                  <td className="num">{formatNumber(position.shares)}</td>
                  <td className="num">{formatEgp(position.avg_buy_price)}</td>
                  <td className="num">{price == null ? NA : formatEgp(price)}</td>
                  <td className="num">{price == null ? NA : formatEgp(position.shares * price)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="table-shell" style={{ maxHeight: 240 }}>
        <table>
          <thead>
            <tr>
              <th>السهم</th>
              <th>العملية</th>
              <th className="num">الكمية</th>
              <th className="num">السعر</th>
            </tr>
          </thead>
          <tbody>
            {(paper?.trades ?? []).length === 0 && (
              <tr>
                <td colSpan={4}>لا توجد صفقات بعد.</td>
              </tr>
            )}
            {(paper?.trades ?? []).map((trade) => (
              <tr key={trade.id}>
                <td>{trade.ticker}</td>
                <td>{trade.side === "buy" ? "شراء" : "بيع"}</td>
                <td className="num">{formatNumber(trade.shares)}</td>
                <td className="num">{formatEgp(trade.price_egp)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
