"use client";

import { NotebookLink } from "@/components/NotebookHeader";
import { useEffect, useMemo, useState } from "react";
import { track } from "@/lib/analytics-client";
import { formatEgp, formatNumber, NA, parsePositive } from "@/lib/format";
import { eligible } from "@/lib/criteria";
import type { Stock } from "@/lib/types";

type PaperPayload = {
  cash_egp: number;
  positions: Array<{ ticker: string; shares: number; avg_buy_price: number }>;
  trades: Array<{
    id: string;
    ticker: string;
    side: "buy" | "sell";
    shares: number;
    price_egp: number;
    created_at: string;
  }>;
};

export function PaperTrade({ stocks, initialTicker }: { stocks: Stock[]; initialTicker?: string }) {
  const halal = useMemo(
    () => stocks.filter((stock) => eligible(stock) && (stock.financials.price_egp ?? 0) > 0),
    [stocks],
  );
  const byTicker = useMemo(() => new Map(stocks.map((stock) => [stock.ticker, stock])), [stocks]);
  const [paper, setPaper] = useState<PaperPayload | null>(null);
  const [error, setError] = useState("");
  const [ticker, setTicker] = useState(halal.find((s) => s.ticker === initialTicker)?.ticker ?? "");
  const [shares, setShares] = useState("10");
  const [side, setSide] = useState<"buy" | "sell">("buy");

  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState("");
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
    void load().catch(() => setError("تعذر تحميل الحساب التدريبي. جرّب تاني."));
  }, []);

  async function submit(reset = false) {
    if (busy || !paper || (!reset && !valid)) return;
    setBusy(true);
    setReceipt("");
    try {
      const res = await fetch("/api/paper", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          reset ? { action: "reset" } : { ticker, side, shares: qty, expectedPrice: price },
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر تنفيذ الصفقة");
        return;
      }
      setPaper(data);
      setError("");
      if (!reset) {
        track("paper_trade", { side });
        setReceipt(
          `اتسجّل ${side === "buy" ? "شراء" : "بيع"} ${qty} سهم من ${ticker} في الحساب الافتراضي. باقي معاك ${formatEgp(data.cash_egp)}.`,
        );
      } else setReceipt("رجعنا الرصيد الافتراضي للبداية.");
    } catch {
      setError("حصلت مشكلة في الاتصال. راجع سجل التدريب قبل ما تكرر العملية.");
    } finally {
      setBusy(false);
    }
  }

  const positions = paper?.positions ?? [];
  const market = positions.reduce((sum, position) => {
    const price = byTicker.get(position.ticker)?.financials.price_egp;
    return price == null ? sum : sum + position.shares * price;
  }, 0);
  const cost = positions.reduce((sum, position) => sum + position.shares * position.avg_buy_price, 0);
  const cash = paper?.cash_egp ?? 100000;
  const equity = cash + market;

  const list = side === "buy" ? halal : stocks.filter((s) => positions.some((p) => p.ticker === s.ticker));
  const price = byTicker.get(ticker)?.financials.price_egp ?? 0;
  const qty = parsePositive(shares) ?? 0;
  const held = positions.find((p) => p.ticker === ticker)?.shares ?? 0;
  const change = side === "buy" ? qty : -qty;
  const after = cash - price * change;
  const weight = equity > 0 ? ((held + change) * price * 100) / equity : 0;
  const valid =
    !!ticker &&
    price > 0 &&
    qty > 0 &&
    Number.isSafeInteger(qty) &&
    after >= 0 &&
    held + change >= 0 &&
    list.some((s) => s.ticker === ticker);
  if (!paper) return <p role="status">{error || "بنفتح حساب التدريب…"}</p>;
  return (
    <div className="stack">
      <div className="summary-strip">
        <span>
          النقد<strong>{formatEgp(cash)}</strong>
        </span>
        <span>
          الأسهم<strong>{formatEgp(market)}</strong>
        </span>
        <span>
          الإجمالي<strong>{formatEgp(equity)}</strong>
        </span>
        <span>
          ربح أو خسارة الحيازات<strong>{formatEgp(market - cost)}</strong>
        </span>
      </div>
      <p className="hint">
        رصيد افتراضي يبدأ من 100,000 ج.م. مفيش فلوس حقيقية. بنستخدم آخر سعر متاح من غير رسوم أو فرق بين البيع
        والشراء. الشراء للي عدّى فحص التدريب بس.
      </p>
      {error && <p className="error">{error}</p>}
      {receipt && (
        <div className="jot" role="status">
          {receipt}{" "}
          <NotebookLink className="book-link" href="/#risk">
            جرّب لو سعر السهم نزل
          </NotebookLink>
        </div>
      )}
      <fieldset
        disabled={busy}
        style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        className="form-grid"
        onChange={() => {
          setReceipt("");
          setError("");
        }}
      >
        <label>
          السهم
          <select value={ticker} onChange={(e) => setTicker(e.target.value)}>
            <option value="">اختار سهم</option>
            {list.map((stock) => (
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
          <select
            value={side}
            onChange={(e) => {
              const next = e.target.value as "buy" | "sell";
              setSide(next);
              if (next === "sell" ? !held : !halal.some((s) => s.ticker === ticker)) setTicker("");
            }}
          >
            <option value="buy">شراء</option>
            <option value="sell">بيع</option>
          </select>
        </label>
      </fieldset>
      {valid ? (
        <div className="jot trade-preview">
          <b>قبل التأكيد</b>
          <p>
            {qty} سهم × {formatEgp(price)} = {formatEgp(price * qty)}
          </p>
          <p>
            الكاش بعد العملية {formatEgp(after)}. السهم ده هيبقى {formatNumber(weight)}٪ من إجمالي الحساب، بما
            فيه الكاش.
          </p>
          <p>لو نزل ٢٠٪ وخليت باقي الأسعار ثابتة، حسابك هيقل {formatEgp(price * (held + change) * 0.2)}.</p>
          <button className="primary" disabled={busy} onClick={() => void submit()}>
            تأكيد {side === "buy" ? "الشراء" : "البيع"} الافتراضي
          </button>
        </div>
      ) : (
        <p role="status">
          {!ticker
            ? side === "sell" && !list.length
              ? "مفيش أسهم عندك للبيع."
              : "اختار سهم للتجربة."
            : !price
              ? "السعر مش متاح."
              : after < 0
                ? "الكاش مش كفاية. قلّل الكمية."
                : held + change < 0
                  ? "معاك بس " + held + " سهم."
                  : "اكتب عدد صحيح موجب."}
        </p>
      )}
      <div className="actions">
        <NotebookLink className="book-link" href="/#invest">
          قبل أول شراء حقيقي
        </NotebookLink>
        <a className="book-link" href="#time">
          جرّب الأسعار القديمة
        </a>
        <button
          className="quiet"
          disabled={busy}
          onClick={() => {
            if (confirm("تمسح سجل التدريب وترجع الرصيد الافتراضي للبداية؟")) void submit(true);
          }}
        >
          إعادة الرصيد
        </button>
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
