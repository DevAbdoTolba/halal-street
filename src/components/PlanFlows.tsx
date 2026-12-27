"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { track } from "@/lib/analytics-client";
import {
  formatEgp,
  formatNumber,
  formatPct,
  NA,
  parsePositive,
} from "@/lib/format";
import type { Stock } from "@/lib/types";

const PICK_ORDER = ["EGAL", "MFPC", "AMOC", "ARCC", "MCQE", "SAUD", "FAIT"];

function stockMap(stocks: Stock[]) {
  return new Map(stocks.map((stock) => [stock.ticker, stock]));
}

function money(value: number | null | undefined, currency: "egp" | "usd", fx: number): string {
  if (value == null || !Number.isFinite(value)) return NA;
  if (currency === "usd") return `${formatNumber(value / fx)} $`;
  return formatEgp(value);
}

function monthlyContribution(futureValue: number, annualRatePct: number, years: number): number | null {
  const months = years * 12;
  if (!(futureValue > 0) || !(months > 0) || annualRatePct < 0) return null;
  if (annualRatePct === 0) return futureValue / months;
  const monthlyRate = Math.pow(1 + annualRatePct / 100, 1 / 12) - 1;
  return (futureValue * monthlyRate) / (Math.pow(1 + monthlyRate, months) - 1);
}

function Step({
  index,
  title,
  state,
  last,
  children,
}: {
  index: number;
  title: string;
  state: "todo" | "active" | "done";
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`step ${state}`}>
      <div className="step-rail">
        <span className="step-num">{index}</span>
        {!last && <i className="step-line" />}
      </div>
      <div className="step-body">
        {state !== "done" && <h2 className="step-title">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

function SummaryLine({ text, onEdit }: { text: string; onEdit: () => void }) {
  return (
    <div className="step-summary">
      <span>{text}</span>
      <button className="quiet" type="button" onClick={onEdit}>
        تعديل
      </button>
    </div>
  );
}

export function Purify({ stocks, initialTicker }: { stocks: Stock[]; initialTicker: string }) {
  const [step, setStep] = useState(initialTicker ? 2 : 1);
  const [query, setQuery] = useState("");
  const [ticker, setTicker] = useState(initialTicker);
  useEffect(() => {
    if (step === 2 && ticker) track("purification_calculated", { ticker });
  }, [step, ticker]);
  const stock = stocks.find((item) => item.ticker === ticker) ?? null;
  const [custom, setCustom] = useState(false);
  const [ratio, setRatio] = useState("");
  const [shares, setShares] = useState("100");
  const [dividend, setDividend] = useState("");
  const [mode, setMode] = useState<"dividend" | "amount">("dividend");

  useEffect(() => {
    if (!initialTicker) return;
    setTicker(initialTicker);
    setStep(2);
  }, [initialTicker]);

  useEffect(() => {
    if (!stock) return;
    setCustom(stock.aaoifi_ratios.purification_ratio_pct == null);
    setRatio(
      stock.aaoifi_ratios.purification_ratio_pct == null
        ? ""
        : String(stock.aaoifi_ratios.purification_ratio_pct),
    );
    setDividend("");
  }, [stock]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stocks;
    return stocks.filter(
      (item) =>
        item.ticker.toLowerCase().includes(q) ||
        item.name_ar.includes(query.trim()) ||
        item.name_en.toLowerCase().includes(q),
    );
  }, [stocks, query]);

  useEffect(() => {
    if (!query.trim()) return;
    if (matches.some((item) => item.ticker === ticker)) return;
    setTicker(matches[0]?.ticker ?? "");
  }, [query, matches, ticker]);

  const usedRatio = custom ? parsePositive(ratio) : stock?.aaoifi_ratios.purification_ratio_pct ?? null;
  const shareCount = parsePositive(shares) ?? 0;
  const price = stock?.financials.price_egp ?? null;
  const yieldPct = stock?.financials.dividend_yield_pct ?? null;
  const estimatedDividend =
    price != null && yieldPct != null ? shareCount * price * (yieldPct / 100) : null;
  const entered = parsePositive(dividend);
  const base = mode === "dividend" ? (entered ?? estimatedDividend) : entered;
  const purify = base != null && usedRatio != null ? base * (usedRatio / 100) : null;

  function goShares(event?: FormEvent) {
    event?.preventDefault();
    if (!stock) return;
    setStep(2);
  }

  return (
    <section>
      <div className="page-head">
        <h1>التطهير</h1>
      </div>
      <p className="hint">اختر السهم، ثم أدخل الكمية. إذا تُرك مبلغ التوزيع فارغًا يُستخدم التقدير من العائد الموثق.</p>
      <div className="stepper">
        <Step index={1} title="اختيار السهم" state={step === 1 ? "active" : "done"}>
          {step === 1 ? (
            <form className="stack" onSubmit={goShares}>
              <label>
                بحث
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="الرمز أو الاسم"
                />
              </label>
              <label>
                السهم
                <select
                  value={matches.some((item) => item.ticker === ticker) ? ticker : ""}
                  onChange={(e) => setTicker(e.target.value)}
                >
                  <option value="">{matches.length === 0 ? "لا توجد نتائج" : "اختر سهمًا"}</option>
                  {matches.map((item) => (
                    <option key={item.ticker} value={item.ticker}>
                      {item.ticker} — {item.name_ar}
                    </option>
                  ))}
                </select>
              </label>
              <div className="result-row">
                <span>نسبة التطهير الموثقة</span>
                <strong>{formatPct(stock?.aaoifi_ratios.purification_ratio_pct ?? null)}</strong>
              </div>
              <button className="primary" type="submit" disabled={!stock}>
                التالي
              </button>
            </form>
          ) : (
            <SummaryLine
              text={`1 · السهم: ${stock?.ticker ?? NA} · نسبة التطهير ${formatPct(stock?.aaoifi_ratios.purification_ratio_pct ?? null)}`}
              onEdit={() => setStep(1)}
            />
          )}
        </Step>
        <Step index={2} title="الكمية والنتيجة" state={step === 2 ? "active" : "todo"} last>
          {step < 2 ? (
            <p className="hint">أدخل عدد الأسهم بعد اختيار السهم.</p>
          ) : (
            <div className="stack">
              <label>
                أساس الحساب
                <select value={mode} onChange={(e) => setMode(e.target.value as "dividend" | "amount")}>
                  <option value="dividend">توزيعات مستلمة</option>
                  <option value="amount">ربح أو قيمة حيازة</option>
                </select>
              </label>
              <label>
                عدد الأسهم
                <input
                  className="hero-input"
                  value={shares}
                  onChange={(e) => setShares(e.target.value)}
                  inputMode="decimal"
                />
              </label>
              <label>
                المبلغ المدخل بالجنيه
                <input
                  value={dividend}
                  onChange={(e) => setDividend(e.target.value)}
                  placeholder="فارغ = التقدير من العائد"
                  inputMode="decimal"
                />
              </label>
              <label className="check">
                <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} />
                نسبة مخصصة
              </label>
              {custom && (
                <label>
                  النسبة المخصصة ٪
                  <input value={ratio} onChange={(e) => setRatio(e.target.value)} />
                </label>
              )}
              <div className="surface">
                <div className="result-row">
                  <span>التوزيع التقديري</span>
                  <strong>{formatEgp(estimatedDividend)}</strong>
                </div>
                <div className="result-row">
                  <span>الأساس المستخدم</span>
                  <strong>{formatEgp(base)}</strong>
                </div>
                <div className="result-row">
                  <span>النسبة المستخدمة</span>
                  <strong>{formatPct(usedRatio)}</strong>
                </div>
                <div className="result-row emphasis">
                  <span>المبلغ الواجب تطهيره</span>
                  <strong>{formatEgp(purify)}</strong>
                </div>
                {usedRatio === 0 && <p className="ok">النسبة 0٪، فلا يلزم تطهير على هذا الأساس.</p>}
                {usedRatio == null && (
                  <p className="error">نسبة التطهير غير متاحة. أدخل نسبة مخصصة إن توفرت من مصدر موثوق.</p>
                )}
              </div>
            </div>
          )}
        </Step>
      </div>
    </section>
  );
}

export function Retire({ stocks, usdRate }: { stocks: Stock[]; usdRate: number }) {
  const picks = useMemo(() => {
    const byTicker = stockMap(stocks);
    return PICK_ORDER.map((ticker) => byTicker.get(ticker)).filter((stock): stock is Stock => Boolean(stock?.retirement_dividend_pick));
  }, [stocks]);

  const [currency, setCurrency] = useState<"egp" | "usd">("egp");
  const [annualReturn, setAnnualReturn] = useState("15");
  const [inflation, setInflation] = useState("12");
  const [includeInflation, setIncludeInflation] = useState(true);
  const [step, setStep] = useState(1);
  const [spend, setSpend] = useState("");
  const [years, setYears] = useState("");
  const [selected, setSelected] = useState<string[]>(picks.map((stock) => stock.ticker));
  const [custom, setCustom] = useState(false);
  const [weights, setWeights] = useState<Record<string, string>>({});

  const fx = usdRate > 0 ? usdRate : 53.83;
  const spendValue = parsePositive(spend);
  const yearsValue = parsePositive(years);
  const returnValue = parsePositive(annualReturn);
  const inflationValue = parsePositive(inflation) ?? 0;

  const chosen = picks.filter((stock) => selected.includes(stock.ticker));
  const weightOf = (ticker: string) => {
    if (!custom) return chosen.length ? 1 / chosen.length : 0;
    const raw = parsePositive(weights[ticker] ?? "") ?? 0;
    const total = chosen.reduce((sum, stock) => sum + (parsePositive(weights[stock.ticker] ?? "") ?? 0), 0);
    return total > 0 ? raw / total : 0;
  };
  const weightedYield = chosen.reduce((sum, stock) => {
    const y = stock.financials.dividend_yield_pct;
    return y == null ? sum : sum + weightOf(stock.ticker) * y;
  }, 0);

  const spendEgp = spendValue == null ? null : currency === "usd" ? spendValue * fx : spendValue;
  const futureMonthlyEgp =
    spendEgp == null || yearsValue == null
      ? null
      : includeInflation
        ? spendEgp * Math.pow(1 + inflationValue / 100, yearsValue)
        : spendEgp;
  const capitalEgp =
    futureMonthlyEgp != null && weightedYield > 0 ? (futureMonthlyEgp * 12) / (weightedYield / 100) : null;
  const monthlyInvestEgp =
    capitalEgp != null && yearsValue != null && returnValue != null
      ? monthlyContribution(capitalEgp, returnValue, yearsValue)
      : null;
  const realMonthlyEgp =
    monthlyInvestEgp == null || yearsValue == null
      ? null
      : includeInflation
        ? monthlyInvestEgp / Math.pow(1 + inflationValue / 100, yearsValue)
        : monthlyInvestEgp;
  const monthlyIncomeEgp =
    capitalEgp != null && weightedYield > 0 ? (capitalEgp * (weightedYield / 100)) / 12 : null;

  function switchCurrency(next: "egp" | "usd") {
    if (next === currency) return;
    const current = parsePositive(spend);
    if (current != null) {
      const converted = next === "usd" ? current / fx : current * fx;
      setSpend(String(Number(converted.toFixed(2))));
    }
    setCurrency(next);
    setAnnualReturn(next === "usd" ? "10" : "15");
    setInflation(next === "usd" ? "3" : "12");
  }

  function submitSpend(event?: FormEvent) {
    event?.preventDefault();
    if (spendValue == null || spendValue <= 0) return;
    setStep(2);
  }

  function submitYears(event?: FormEvent) {
    event?.preventDefault();
    if (yearsValue == null || yearsValue <= 0) return;
    setStep(3);
  }

  const presets = currency === "egp" ? [9000, 15000, 25000] : [200, 400, 800];
  const yearPresets = [5, 10, 15, 20];

  return (
    <section>
      <div className="page-head">
        <h1>التقاعد الحلال</h1>
      </div>
      <div className="assumptions">
        <label>
          العائد المتوقع ٪
          <input value={annualReturn} onChange={(e) => setAnnualReturn(e.target.value)} inputMode="decimal" />
        </label>
        <label>
          التضخم ٪
          <input value={inflation} onChange={(e) => setInflation(e.target.value)} inputMode="decimal" />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={includeInflation}
            onChange={(e) => setIncludeInflation(e.target.checked)}
          />
          تضمين التضخم
        </label>
        <div className="segment">
          <button className={currency === "egp" ? "on" : ""} type="button" onClick={() => switchCurrency("egp")}>
            ج.م
          </button>
          <button className={currency === "usd" ? "on" : ""} type="button" onClick={() => switchCurrency("usd")}>
            $
          </button>
        </div>
      </div>

      <div className="stepper">
        <Step index={1} title="مصاريفك الشهرية" state={step === 1 ? "active" : "done"}>
          {step === 1 ? (
            <form className="stack" onSubmit={submitSpend}>
              <p className="question">كم تنفق شهرياً؟</p>
              <input
                className="hero-input"
                value={spend}
                onChange={(e) => setSpend(e.target.value)}
                inputMode="decimal"
                placeholder={currency === "egp" ? "0" : "0"}
                autoFocus
              />
              <div className="chips">
                {presets.map((value) => (
                  <button
                    key={value}
                    className={spend === String(value) ? "on" : ""}
                    type="button"
                    onClick={() => setSpend(String(value))}
                  >
                    {formatNumber(value, 0)}
                  </button>
                ))}
              </div>
              <button className="primary" type="submit">
                التالي
              </button>
            </form>
          ) : (
            <SummaryLine
              text={`1 · مصاريفك الشهرية: ${
                spendValue == null
                  ? NA
                  : currency === "usd"
                    ? `${formatNumber(spendValue, Number.isInteger(spendValue) ? 0 : 2)} $`
                    : formatEgp(spendValue, Number.isInteger(spendValue) ? 0 : 2)
              }`}
              onEdit={() => setStep(1)}
            />
          )}
        </Step>

        <Step index={2} title="مدة الاستثمار" state={step === 2 ? "active" : step > 2 ? "done" : "todo"}>
          {step < 2 ? (
            <p className="hint">كم سنة ناوي تستثمر؟</p>
          ) : step === 2 ? (
            <form className="stack" onSubmit={submitYears}>
              <p className="question">كم سنة ناوي تستثمر؟</p>
              <div className="chips">
                {yearPresets.map((value) => (
                  <button
                    key={value}
                    className={years === String(value) ? "on" : ""}
                    type="button"
                    onClick={() => setYears(String(value))}
                  >
                    {formatNumber(value, 0)} سنة
                  </button>
                ))}
              </div>
              <input
                className="hero-input"
                value={years}
                onChange={(e) => setYears(e.target.value)}
                inputMode="decimal"
                placeholder="عدد السنوات"
              />
              <button className="primary" type="submit">
                عرض خطة تقاعدك
              </button>
            </form>
          ) : (
            <SummaryLine
              text={`2 · مدة الاستثمار: ${yearsValue == null ? NA : `${formatNumber(yearsValue, 0)} سنة`}`}
              onEdit={() => setStep(2)}
            />
          )}
        </Step>

        <Step index={3} title="خطة تقاعدك" state={step === 3 ? "active" : "todo"} last>
          {step < 3 ? (
            <p className="hint">تظهر الخطة بعد المصروف والمدة.</p>
          ) : (
            <div className="stack">
              <div className="plan-head">
                <div>
                  <div className="muted small">الاستثمار الشهري المطلوب</div>
                  <strong>{money(monthlyInvestEgp, currency, fx)}</strong>
                </div>
                {includeInflation && (
                  <div>
                    <div className="muted small">بالقيمة الحقيقية اليوم</div>
                    <strong>{money(realMonthlyEgp, currency, fx)}</strong>
                  </div>
                )}
                <div className="result-row">
                  <span>رأس المال المستهدف عند التقاعد</span>
                  <strong>{money(capitalEgp, currency, fx)}</strong>
                </div>
                <div className="result-row">
                  <span>الدخل الشهري المتوقع من التوزيعات الحلال</span>
                  <strong>{money(monthlyIncomeEgp, currency, fx)}</strong>
                </div>
                {includeInflation && (
                  <div className="result-row">
                    <span>المصروف الشهري بعد التضخم</span>
                    <strong>{money(futureMonthlyEgp, currency, fx)}</strong>
                  </div>
                )}
              </div>
              <p className="hint">
                رأس المال = المصروف السنوي المستهدف ÷ عائد التوزيعات المرجح للمختارات الموثقة.
                الاستثمار الشهري هو القسط اللازم لبلوغ ذلك الرأس مال خلال المدة عند العائد المتوقع.
                سعر الدولار المستخدم {formatNumber(fx)} ج.م.
              </p>
              <div className="page-head">
                <h2 className="step-title">توزيع الاستثمار الشهري على الأسهم الحلال المقترحة</h2>
                <button
                  className="quiet"
                  type="button"
                  onClick={() => {
                    if (!custom) {
                      const next: Record<string, string> = {};
                      for (const stock of picks) next[stock.ticker] = selected.includes(stock.ticker) ? "1" : "0";
                      setWeights(next);
                    }
                    setCustom(!custom);
                  }}
                >
                  {custom ? "توزيع متساوٍ" : "تخصيص الأوزان"}
                </button>
              </div>
              <div className="table-shell" style={{ maxHeight: "none" }}>
                <table>
                  <thead>
                    <tr>
                      {custom && <th />}
                      <th>السهم</th>
                      <th className="num">العائد</th>
                      <th className="num">P/E</th>
                      <th className="num">شهريًا</th>
                      {custom && <th>الوزن</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {picks.map((stock) => {
                      const on = selected.includes(stock.ticker);
                      const amount = on && monthlyInvestEgp != null ? monthlyInvestEgp * weightOf(stock.ticker) : null;
                      return (
                        <tr key={stock.ticker}>
                          {custom && (
                            <td>
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={(e) =>
                                  setSelected((prev) =>
                                    e.target.checked ? [...prev, stock.ticker] : prev.filter((item) => item !== stock.ticker),
                                  )
                                }
                              />
                            </td>
                          )}
                          <td>
                            <div className="ticker">{stock.ticker}</div>
                            <div className="name">{stock.name_ar}</div>
                          </td>
                          <td className="num">{formatPct(stock.financials.dividend_yield_pct)}</td>
                          <td className="num">{stock.financials.pe_ratio == null ? NA : formatNumber(stock.financials.pe_ratio)}</td>
                          <td className="num">{amount == null ? "—" : formatEgp(amount)}</td>
                          {custom && (
                            <td>
                              <input
                                value={weights[stock.ticker] ?? ""}
                                onChange={(e) => setWeights((prev) => ({ ...prev, [stock.ticker]: e.target.value }))}
                                disabled={!on}
                              />
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="hint">العائد المرجح الحالي {formatPct(weightedYield)}. المبالغ الشهرية في الجدول بالجنيه.</p>
            </div>
          )}
        </Step>
      </div>
    </section>
  );
}
