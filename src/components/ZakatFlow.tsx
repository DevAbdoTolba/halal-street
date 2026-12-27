"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { track } from "@/lib/analytics-client";
import { zakatRate } from "@/lib/finance-math";
import { formatEgp, formatNumber, formatPct, NA, parsePositive } from "@/lib/format";
import type { HoldingIntent, PortfolioPayload, Stock, StocksFile } from "@/lib/types";

const RECIPIENTS = [
  ["الفقراء", "من لا يجد كفايته."],
  ["المساكين", "من يجد بعض كفايته ولا تتم."],
  ["العاملون عليها", "من يتولى جمع الزكاة وتوزيعها."],
  ["المؤلفة قلوبهم", "من يُرجى تأليف قلبه على الإسلام أو كف أذاه."],
  ["في الرقاب", "في عتق الرقاب وفك الأسر."],
  ["الغارمون", "من لزمه دين لا يقدر على وفائه."],
  ["في سبيل الله", "في وجوه البر التي بينها أهل العلم، ومنها الجهاد في سبيل الله."],
  ["ابن السبيل", "المسافر المنقطع عن ماله."],
] as const;

type GoldKarat = "24" | "21" | "18";
type GoldRow = { id: number; karat: GoldKarat; grams: string };
type Liability = { id: number; label: string; amount: string };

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

export function Zakat({
  metadata,
  stocks,
  portfolio,
  onSaveSettings,
}: {
  metadata: StocksFile["metadata"];
  stocks: Stock[];
  portfolio: PortfolioPayload;
  onSaveSettings: (payload: { gold_21k_egp: number | null; gold_24k_egp: number | null; usd_egp: number | null }) => Promise<void>;
}) {
  const byTicker = new Map(stocks.map((stock) => [stock.ticker, stock]));
  const [step, setStep] = useState(1);
  useEffect(() => {
    if (step === 3) track("zakat_calculated");
  }, [step]);
  const [calendar, setCalendar] = useState<"hijri" | "gregorian">("hijri");
  const [gold21, setGold21] = useState(String(portfolio.settings.gold_21k_egp ?? metadata.gold_21k_egp_per_gram));
  const [gold24, setGold24] = useState(String(portfolio.settings.gold_24k_egp ?? metadata.gold_24k_egp_per_gram));
  const [usdRate, setUsdRate] = useState(String(portfolio.settings.usd_egp ?? metadata.usd_egp_rate));
  const [cashEgp, setCashEgp] = useState("0");
  const [cashUsd, setCashUsd] = useState("0");
  const [goldRows, setGoldRows] = useState<GoldRow[]>([{ id: 1, karat: "21", grams: "0" }]);
  const [azGold, setAzGold] = useState("0");
  const [silverGrams, setSilverGrams] = useState("0");
  const [silverPrice, setSilverPrice] = useState("");
  const [liabilities, setLiabilities] = useState<Liability[]>([]);
  const [longMethod, setLongMethod] = useState<"conservative" | "net">("conservative");
  const [manual, setManual] = useState<Array<{ ticker: string; shares: number; intent: HoldingIntent }>>([]);
  const [manualTicker, setManualTicker] = useState(stocks.find((stock) => stock.shariah_status === "halal")?.ticker ?? stocks[0]?.ticker ?? "");
  const [manualShares, setManualShares] = useState("");
  const [manualIntent, setManualIntent] = useState<HoldingIntent>("long_term");
  const [pricesOpen, setPricesOpen] = useState(false);
  const [recipientsOpen, setRecipientsOpen] = useState(false);
  const [stepError, setStepError] = useState("");

  const g21 = parsePositive(gold21) ?? metadata.gold_21k_egp_per_gram;
  const g24 = parsePositive(gold24) ?? metadata.gold_24k_egp_per_gram;
  const g18 = g24 * (18 / 24);
  const fx = parsePositive(usdRate) ?? metadata.usd_egp_rate;
  const rate = zakatRate(calendar);
  const nisab = 85 * g21;
  const cash = (parsePositive(cashEgp) ?? 0) + (parsePositive(cashUsd) ?? 0) * fx;
  const karatPrice = (karat: GoldKarat) => (karat === "24" ? g24 : karat === "21" ? g21 : g18);
  const gold =
    goldRows.reduce((sum, row) => sum + (parsePositive(row.grams) ?? 0) * karatPrice(row.karat), 0) +
    (parsePositive(azGold) ?? 0);
  const silverQty = parsePositive(silverGrams) ?? 0;
  const silverUnit = parsePositive(silverPrice);
  const silver = silverQty > 0 && silverUnit != null ? silverQty * silverUnit : 0;
  const debts = liabilities.reduce((sum, row) => sum + (parsePositive(row.amount) ?? 0), 0);

  const holdings = [
    ...portfolio.holdings.map((holding) => ({
      ticker: holding.ticker,
      shares: holding.shares,
      intent: holding.intent,
      zakatable_assets_egp: holding.zakatable_assets_egp,
      source: "saved" as const,
    })),
    ...manual.map((holding) => ({
      ticker: holding.ticker,
      shares: holding.shares,
      intent: holding.intent,
      zakatable_assets_egp: null as number | null,
      source: "manual" as const,
    })),
  ];

  let stocksValue = 0;
  let stocksBase = 0;
  let missingNet = false;
  for (const holding of holdings) {
    const stock = byTicker.get(holding.ticker);
    const price = stock?.financials.price_egp;
    if (price == null) continue;
    const market = holding.shares * price;
    stocksValue += market;
    if (holding.intent === "trading" || longMethod === "conservative" || holding.source === "manual") {
      stocksBase += market;
    } else if (holding.zakatable_assets_egp == null) {
      missingNet = true;
    } else {
      stocksBase += holding.zakatable_assets_egp;
    }
  }

  const gross = cash + gold + silver + stocksValue;
  const zakatableBase = cash + gold + silver + stocksBase;
  const net = gross - debts;
  const reached = net >= nisab;
  const zakatDue = reached ? Math.max(0, zakatableBase - debts) * rate : 0;

  function addManual() {
    const shares = parsePositive(manualShares);
    if (!manualTicker || !shares) return;
    setManual((prev) => [...prev, { ticker: manualTicker, shares, intent: manualIntent }]);
    setManualShares("");
  }

  function goHoldings(event?: FormEvent) {
    event?.preventDefault();
    if (silverQty > 0 && silverUnit == null) {
      setStepError("أدخل سعر جرام الفضة قبل المتابعة.");
      return;
    }
    setStepError("");
    setStep(2);
  }

  return (
    <section>
      <div className="page-head">
        <h1>الزكاة</h1>
        <button className="quiet" type="button" onClick={() => setRecipientsOpen(true)}>
          مصارف الزكاة الثمانية
        </button>
      </div>
      <p className="hint">
        النصاب الموثق 85 غ عيار 21 = {formatEgp(metadata.nisab_egp_85g_21k, 0)} عند {formatEgp(metadata.gold_21k_egp_per_gram, 0)}.
      </p>
      <div className="assumptions">
        <span className="field-label">التقويم</span>
        <div className="segment">
          <button className={calendar === "hijri" ? "on" : ""} type="button" onClick={() => setCalendar("hijri")}>
            هجري 2.5٪
          </button>
          <button className={calendar === "gregorian" ? "on" : ""} type="button" onClick={() => setCalendar("gregorian")}>
            ميلادي 2.577٪
          </button>
        </div>
      </div>
      <div className="stepper">
        <Step index={1} title="النقد والذهب" state={step === 1 ? "active" : "done"}>
          {step === 1 ? (
            <form className="stack" onSubmit={goHoldings}>
              <div className="form-grid">
                <label>
                  نقد بالجنيه
                  <input value={cashEgp} onChange={(e) => setCashEgp(e.target.value)} inputMode="decimal" />
                </label>
                <label>
                  نقد بالدولار
                  <input value={cashUsd} onChange={(e) => setCashUsd(e.target.value)} inputMode="decimal" />
                </label>
              </div>
              <div className="stack">
                {goldRows.map((row) => (
                  <div className="form-grid" key={row.id}>
                    <label>
                      عيار الذهب
                      <select
                        value={row.karat}
                        onChange={(e) =>
                          setGoldRows((prev) =>
                            prev.map((item) => (item.id === row.id ? { ...item, karat: e.target.value as GoldKarat } : item)),
                          )
                        }
                      >
                        <option value="24">عيار 24 · {formatNumber(g24, 0)} ج/جم</option>
                        <option value="21">عيار 21 · {formatNumber(g21, 0)} ج/جم</option>
                        <option value="18">عيار 18 · {formatNumber(g18)} ج/جم</option>
                      </select>
                    </label>
                    <label>
                      الجرامات
                      <input
                        value={row.grams}
                        onChange={(e) =>
                          setGoldRows((prev) =>
                            prev.map((item) => (item.id === row.id ? { ...item, grams: e.target.value } : item)),
                          )
                        }
                        inputMode="decimal"
                      />
                    </label>
                  </div>
                ))}
                <button
                  className="quiet"
                  type="button"
                  onClick={() => setGoldRows((prev) => [...prev, { id: Date.now(), karat: "21", grams: "0" }])}
                >
                  + إضافة عيار
                </button>
                <p className="hint">
                  عيار 18 مشتق من سعر عيار 24 الموثق بنسبة 18/24. حلي الاستعمال فيه خلاف فقهي؛ أدخل الجرامات التي ترى إخراج زكاتها.
                </p>
                <label>
                  قيمة ذهب مدخر بالجنيه
                  <input value={azGold} onChange={(e) => setAzGold(e.target.value)} inputMode="decimal" />
                </label>
              </div>
              <div className="form-grid">
                <label>
                  فضة بالجرام
                  <input value={silverGrams} onChange={(e) => setSilverGrams(e.target.value)} inputMode="decimal" />
                </label>
                <label>
                  سعر جرام الفضة
                  <input
                    value={silverPrice}
                    onChange={(e) => setSilverPrice(e.target.value)}
                    placeholder="أدخل السعر"
                    inputMode="decimal"
                  />
                </label>
              </div>
              <p className="hint">سعر الفضة غير محفوظ في البيانات الموثقة، لذلك يبقى الحقل فارغًا حتى تدخله.</p>
              <div className="stack">
                <div className="page-head">
                  <span className="field-label">الالتزامات الواجبة عن سنة الحول</span>
                  <button
                    className="quiet"
                    type="button"
                    onClick={() => setLiabilities((prev) => [...prev, { id: Date.now(), label: "", amount: "" }])}
                  >
                    + إضافة التزام
                  </button>
                </div>
                {liabilities.map((row) => (
                  <div className="form-grid" key={row.id}>
                    <label>
                      البيان
                      <input
                        value={row.label}
                        onChange={(e) =>
                          setLiabilities((prev) =>
                            prev.map((item) => (item.id === row.id ? { ...item, label: e.target.value } : item)),
                          )
                        }
                        placeholder="قسط أو دين"
                      />
                    </label>
                    <label>
                      المبلغ
                      <input
                        value={row.amount}
                        onChange={(e) =>
                          setLiabilities((prev) =>
                            prev.map((item) => (item.id === row.id ? { ...item, amount: e.target.value } : item)),
                          )
                        }
                        inputMode="decimal"
                      />
                    </label>
                  </div>
                ))}
              </div>
              <button className="quiet" type="button" onClick={() => setPricesOpen(!pricesOpen)}>
                أسعار الذهب والدولار
              </button>
              {pricesOpen && (
                <div className="form-grid">
                  <label>
                    سعر جرام عيار 21
                    <input value={gold21} onChange={(e) => setGold21(e.target.value)} />
                  </label>
                  <label>
                    سعر جرام عيار 24
                    <input value={gold24} onChange={(e) => setGold24(e.target.value)} />
                  </label>
                  <label>
                    سعر الدولار
                    <input value={usdRate} onChange={(e) => setUsdRate(e.target.value)} />
                  </label>
                  <div className="actions">
                    <button
                      className="ghost"
                      type="button"
                      onClick={() =>
                        void onSaveSettings({
                          gold_21k_egp: parsePositive(gold21),
                          gold_24k_egp: parsePositive(gold24),
                          usd_egp: parsePositive(usdRate),
                        })
                      }
                    >
                      حفظ الأسعار
                    </button>
                  </div>
                </div>
              )}
              {stepError && <p className="error">{stepError}</p>}
              <div className="actions">
                <button className="primary" type="submit">
                  التالي
                </button>
                <button
                  className="ghost"
                  type="button"
                  onClick={() => {
                    setCashEgp("0");
                    setCashUsd("0");
                    setGoldRows([{ id: 1, karat: "21", grams: "0" }]);
                    setAzGold("0");
                    setSilverGrams("0");
                    setSilverPrice("");
                    setLiabilities([]);
                    setStepError("");
                    setStep(2);
                  }}
                >
                  تخطي إن كانت صفرًا
                </button>
              </div>
            </form>
          ) : (
            <SummaryLine text={`1 · النقد والذهب والفضة: ${formatEgp(cash + gold + silver)}`} onEdit={() => setStep(1)} />
          )}
        </Step>

        <Step index={2} title="الأسهم والمحفظة" state={step === 2 ? "active" : step > 2 ? "done" : "todo"}>
          {step < 2 ? (
            <p className="hint">الحيازات المحفوظة تُحمَّل هنا تلقائيًا.</p>
          ) : step === 2 ? (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                setStep(3);
              }}
            >
              <label>
                طريقة الأسهم طويلة الأجل
                <select value={longMethod} onChange={(e) => setLongMethod(e.target.value as "conservative" | "net")}>
                  <option value="conservative">تقدير متحفظ 2.5٪ من القيمة السوقية</option>
                  <option value="net">صافي الأصول الزكوية المدخلة</option>
                </select>
              </label>
              <p className="hint">أسهم المتاجرة تُحسب على كامل القيمة. النسبة تتبع التقويم المختار.</p>
              <div className="table-shell" style={{ maxHeight: 240 }}>
                <table>
                  <thead>
                    <tr>
                      <th>السهم</th>
                      <th>النوع</th>
                      <th className="num">الكمية</th>
                      <th className="num">القيمة</th>
                      <th className="num">الأصول الزكوية</th>
                    </tr>
                  </thead>
                  <tbody>
                    {holdings.length === 0 && (
                      <tr>
                        <td colSpan={5}>لا توجد حيازات بعد. يمكن إضافة إدخال سريع.</td>
                      </tr>
                    )}
                    {holdings.map((holding, index) => {
                      const stock = byTicker.get(holding.ticker);
                      const price = stock?.financials.price_egp ?? null;
                      return (
                        <tr key={`${holding.source}-${holding.ticker}-${index}`}>
                          <td>{holding.ticker}</td>
                          <td>{holding.intent === "trading" ? "متاجرة" : "طويل الأجل"}</td>
                          <td className="num">{formatNumber(holding.shares)}</td>
                          <td className="num">{price == null ? NA : formatEgp(holding.shares * price)}</td>
                          <td className="num">{holding.source === "manual" ? NA : formatEgp(holding.zakatable_assets_egp)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="form-grid">
                <label>
                  إدخال سريع
                  <select value={manualTicker} onChange={(e) => setManualTicker(e.target.value)}>
                    {stocks.map((stock) => (
                      <option key={stock.ticker} value={stock.ticker}>
                        {stock.ticker} — {stock.name_ar}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  الكمية
                  <input value={manualShares} onChange={(e) => setManualShares(e.target.value)} inputMode="decimal" />
                </label>
                <label>
                  النوع
                  <select value={manualIntent} onChange={(e) => setManualIntent(e.target.value as HoldingIntent)}>
                    <option value="long_term">طويل الأجل</option>
                    <option value="trading">متاجرة</option>
                  </select>
                </label>
                <div className="actions">
                  <button className="ghost" type="button" onClick={addManual}>
                    إضافة للحساب
                  </button>
                </div>
              </div>
              {missingNet && longMethod === "net" && (
                <p className="error">بعض الحيازات بلا أصول زكوية مدخلة، فلم تُحسب بهذه الطريقة.</p>
              )}
              <button className="primary" type="submit">
                عرض نتيجة الزكاة
              </button>
            </form>
          ) : (
            <SummaryLine text={`2 · الأسهم: ${formatEgp(stocksValue)}`} onEdit={() => setStep(2)} />
          )}
        </Step>

        <Step index={3} title="نتيجة الزكاة" state={step === 3 ? "active" : "todo"} last>
          {step < 3 ? (
            <p className="hint">تظهر النتيجة بعد مراجعة النقد والأسهم.</p>
          ) : (
            <div className="surface">
              <div className="result-row">
                <span>النسبة</span>
                <strong>{formatPct(rate * 100, calendar === "gregorian" ? 3 : 1)}</strong>
              </div>
              <div className="result-row">
                <span>النصاب</span>
                <strong>{formatEgp(nisab, 0)}</strong>
              </div>
              <div className="result-row">
                <span>الوعاء قبل الالتزامات</span>
                <strong>{formatEgp(gross)}</strong>
              </div>
              <div className="result-row">
                <span>الالتزامات</span>
                <strong>{formatEgp(debts)}</strong>
              </div>
              <div className="result-row">
                <span>الوعاء بعد الالتزامات</span>
                <strong>{formatEgp(net)}</strong>
              </div>
              <div className="result-row">
                <span>الحالة</span>
                <strong>{reached ? "بلغ النصاب" : "لم يبلغ النصاب"}</strong>
              </div>
              <div className="muted small">الزكاة المستحقة</div>
              <div className="big">{formatEgp(zakatDue)}</div>
              <p className="hint">
                تُخصم الالتزامات الواجبة خلال الحول قبل فحص النصاب. النسبة {calendar === "hijri" ? "2.5٪ للسنة الهجرية" : "2.577٪ للسنة الميلادية"}.
                هذا تقدير تعليمي من القيم المدخلة والأسعار الموثقة.
              </p>
            </div>
          )}
        </Step>
      </div>

      {recipientsOpen && (
        <div className="modal-backdrop" onClick={() => setRecipientsOpen(false)}>
          <div className="modal stack" onClick={(event) => event.stopPropagation()} role="dialog" aria-label="مصارف الزكاة الثمانية">
            <div className="page-head">
              <h1>مصارف الزكاة الثمانية</h1>
              <button className="quiet" type="button" onClick={() => setRecipientsOpen(false)}>
                إغلاق
              </button>
            </div>
            <p className="hint">من قوله تعالى في سورة التوبة: إنما الصدقات للفقراء والمساكين… الآية 60. هذا عرض تعليمي للمصارف، وليس فتوى في حالة بعينها.</p>
            {RECIPIENTS.map(([title, note], index) => (
              <div className="result-row" key={title}>
                <span>
                  {index + 1} · {title}
                </span>
                <strong className="small">{note}</strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
