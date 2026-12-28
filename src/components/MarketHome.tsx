import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  Eye,
  EyeOff,
  Search,
  SlidersHorizontal,
  ChartNoAxesCombined,
  Wallet,
  ChevronDown,
  GraduationCap,
} from "lucide-react";
import snapshot from "../../data/egx_closes.json";
import { closes } from "@/lib/price-trail";
import { eligible } from "@/lib/criteria";
import type { Stock, HistoryPoint, PortfolioPayload } from "@/lib/types";
import type { PaperPayload } from "@/lib/paper";
import type { historyFor } from "@/lib/valuations";
import { accountValue } from "@/lib/training";
import { Money, mark } from "./TrainingViews";
import { NotebookLink } from "./NotebookHeader";
import { fmt } from "./journey/Controls";

type History = Awaited<ReturnType<typeof historyFor>>;
type Props = {
  stocks: Stock[];
  portfolio: PortfolioPayload;
  error: string;
  dates: HistoryPoint[];
  advance: () => void;
  select: (s: Stock) => void;
  label: string;
};
function Line({ values, mini = false }: { values: number[]; mini?: boolean }) {
  const low = Math.min(...values),
    high = Math.max(...values);
  const w = mini ? 90 : 360,
    h = mini ? 30 : 90;
  const path = values.map((v, i) => [
    ((w - 8) * i) / (values.length - 1) + 4,
    low === high ? h / 2 : h - 5 - ((h - 10) * (v - low)) / (high - low),
  ]);
  return (
    <svg
      className={mini ? "spark" : "asset-graph"}
      role="img"
      aria-label={fmt(values[0]) + " ← " + fmt(values.at(-1)!)}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
    >
      {!mini && <path d={`M${path.join(" L")}V${h}H4Z`} fill="currentColor" opacity=".085" />}
      <polyline
        points={path.join(" ")}
        stroke="currentColor"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeWidth={mini ? 2 : 2.6}
      />
      <circle cx={w - 4} cy={path.at(-1)![1]} r={mini ? 2 : 3.5} fill="currentColor" />
    </svg>
  );
}
function Trend({ data, real }: { data: History; real: boolean }) {
  const [range, change] = useState(data.points.at(-2)!.age < 7 ? 7 : 180);
  const points = data.points.filter((p) => range === 180 || p.age < range);
  const date = (at: string) =>
    new Date(at).toLocaleString("ar-EG-u-nu-latn", {
      timeZone: "Africa/Cairo",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      second: range === 1 ? "2-digit" : undefined,
    });
  return (
    <div className="asset-trend">
      {points.length > 1 ? (
        <>
          <Line values={points.map((p) => p.total)} />
          <div className="level-flex" dir="ltr">
            <small>{date(points[0].at)}</small>
            <small>{date(points.at(-1)!.at)}</small>
          </div>
        </>
      ) : (
        <p>محتاجين تسجيلين في الفترة دي عشان نرسم التغيّر.</p>
      )}
      <div className="periods">
        {[1, 7, 30, 180].map((n, i) => (
          <button key={n} aria-pressed={range === n} onClick={() => change(n)}>
            {["يوم", "أسبوع", "شهر", "٦ شهور"][i]}
          </button>
        ))}
      </div>
      {real && <small>القيمة شاملة أي إضافات أو سحب.</small>}
    </div>
  );
}
function sign(n: number) {
  const value = Math.round(n * 100) / 100;
  return (value > 0 ? "+" : "") + fmt(value || 0);
}
function PriceRange({ stock }: { stock: Stock }) {
  const { week_52_low: low, week_52_high: high, price_egp: price } = stock.financials;
  if (low == null || high == null || price == null || low >= high || price < low || price > high) return null;
  return (
    <span className="quote-trend" title={fmt(low) + " – " + fmt(high) + " ج.م"}>
      <span className="year-track" role="img" aria-label={"أقل سعر " + fmt(low) + " وأعلى سعر " + fmt(high)}>
        <i style={{ left: (100 * (price - low)) / (high - low) + "%" }} />
      </span>
      <small>نطاق 52 أسبوع</small>
    </span>
  );
}
function priceTrend(stock: Stock, data: History | null, dates: HistoryPoint[]) {
  const daily = data?.closes.find(
    (line) => line.symbol === stock.ticker || line.symbol === stock.yahoo_symbol,
  );
  if (daily) return { values: daily.values, label: "إقفال يومي · " + daily.end };
  const saved = closes(
    snapshot.dates,
    (snapshot.closes as Record<string, (number | null)[]>)[stock.ticker],
  ).slice(-22);
  if (saved.length > 1)
    return { values: saved.map((p) => p.close), label: saved.length + " جلسة · " + saved.at(-1)!.time };
  const values = dates.slice(-12).map((d) => d.levels[stock.ticker + "_close_egp"]);
  if (values.length > 1 && values.every((n) => n > 0))
    return { values, label: "إقفال شهري · " + dates.at(-1)!.date };
}
export function MarketHome({ stocks, portfolio, error, dates, advance, select, label }: Props) {
  const [real, switchAccount] = useState(false);
  const [paper, setPaper] = useState<PaperPayload | null>(null);
  const [data, setData] = useState<History | null>(null);
  const [failed, fail] = useState(false),
    [historyFailed, historyFail] = useState(false);
  const [retry, reload] = useState(0);
  const [hidden, hide] = useState(() => {
    try {
      return sessionStorage.getItem("daftar.hide") === "1";
    } catch {
      return false;
    }
  });
  const [tab, choose] = useState<"owned" | "browse" | null>(null);
  const [query, search] = useState("");
  const byTicker = useMemo(() => new Map(stocks.map((s) => [s.ticker, s])), [stocks]);
  useEffect(() => {
    const controller = new AbortController();
    const get = async (url: string) => {
      const timer = window.setTimeout(() => controller.abort("timeout"), 15000);
      try {
        const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
        if (!res.ok) throw Error();
        return await res.json();
      } finally {
        window.clearTimeout(timer);
      }
    };
    async function load() {
      if (!real) {
        try {
          const result = await get("/api/paper");
          if (!controller.signal.aborted) setPaper(result);
        } catch {
          if (!controller.signal.aborted || controller.signal.reason === "timeout") fail(true);
          return;
        }
      }
      try {
        const result = await get("/api/valuations?account=" + (real ? "real" : "paper"));
        if (!controller.signal.aborted) setData(result);
      } catch {
        if (!controller.signal.aborted || controller.signal.reason === "timeout") historyFail(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [real, retry, stocks, portfolio.holdings]);
  const account = real ? { cash_egp: 0, positions: portfolio.holdings, trades: [] } : paper;
  const values = account ? accountValue(account, byTicker) : null;
  const positions = account?.positions ?? [];
  const owned = tab ? tab === "owned" : positions.length > 0 && !query;
  const matches = stocks
    .filter(
      (s) =>
        eligible(s) &&
        (s.name_ar + " " + s.ticker + " " + s.sector_ar).toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => a.name_ar.localeCompare(b.name_ar, "ar"));
  const problems = real ? !!error : failed;
  const money = (n?: number | null, live = false) =>
    hidden ? "••••" : n == null ? "غير متاح" : <Money value={n} live={live} />;
  const delta = (n: number) => (
    <bdi dir="ltr" className={n < 0 ? "negative" : "positive"}>
      {sign(n)}
    </bdi>
  );
  return (
    <section className="market-home">
      <div className="level-flex market-controls">
        <h1>السوق</h1>
        <div className="account-switch">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              aria-pressed={v === real}
              onClick={() => {
                if (real !== v) {
                  switchAccount(v);
                  choose(null);
                  setData(null);
                  historyFail(false);
                  fail(false);
                  setPaper(null);
                  search("");
                }
              }}
            >
              {v ? <Wallet /> : <GraduationCap />}
              {v ? "أسهمي المسجّلة" : "تدريب"}
            </button>
          ))}
        </div>
      </div>
      <div className="market-layout">
        <div>
          <div className="account-hero">
            <div className="balance-name">
              {real ? "قيمة الأسهم المسجّلة" : "إجمالي الرصيد الافتراضي"}
              <button
                aria-label={hidden ? "إظهار الرصيد" : "إخفاء الرصيد"}
                onClick={() => {
                  hide(!hidden);
                  try {
                    sessionStorage.setItem("daftar.hide", hidden ? "0" : "1");
                  } catch {}
                }}
              >
                {hidden ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {problems ? (
              <button
                className="retry-wallet"
                onClick={() => {
                  if (real) location.reload();
                  else {
                    fail(false);
                    reload(retry + 1);
                  }
                }}
              >
                تعذّر تحميل الحساب · حاول تاني
              </button>
            ) : !account ? (
              <p>بنفتح حسابك…</p>
            ) : (
              <>
                <div className="balance-total" key={real ? "real" : "paper"}>
                  {money(values?.total, true)}
                </div>
                {values && positions.length > 0 && !hidden && (
                  <div className="account-profit">
                    ربح / خسارة الأسهم {delta(values.profit)} ج.م{" "}
                    {data?.previous != null && <> · اليوم {delta(values.total - data.previous)} ج.م</>}
                  </div>
                )}
                {!values && <small>ناقص سعر سهم عشان نحسب الإجمالي.</small>}
                {!real && (
                  <div className="cash-split">
                    <div>
                      كاش متاح<b>{money(account.cash_egp)}</b>
                    </div>
                    <div>
                      في الأسهم<b>{money(values?.market)}</b>
                    </div>
                  </div>
                )}
                {!hidden && values && data && data.points.length >= 2 && <Trend data={data} real={real} />}
                {!hidden && values && data && data.points.length < 2 && (
                  <small className="history-note">
                    <ChartNoAxesCombined size={15} />
                    الرسم هيظهر مع تاني تسجيل للقيمة
                  </small>
                )}
                {historyFailed && <small>سجل القيمة مش متاح حاليًا</small>}
              </>
            )}
          </div>
          <div className="market-links">
            <a href={real ? "#portfolio" : "#paper//account"}>
              {real ? "سجّل أو عدّل حيازاتك" : "سجل العمليات"}
              <ChevronLeft size={15} />
            </a>
            <NotebookLink href="/#challenge/shop/0">يعني إيه سهم؟</NotebookLink>
          </div>
        </div>
        <div className="market-feed">
          <div className="market-tabs">
            <button aria-pressed={!owned} onClick={() => choose("browse")}>
              استكشف
            </button>
            <button aria-pressed={owned} onClick={() => choose("owned")}>
              أصولي {positions.length > 0 && !hidden && <span>{positions.length}</span>}
            </button>
            <button onClick={advance} aria-label="جدول الأسهم والفحص المتقدّم">
              <SlidersHorizontal size={16} />
              فحص متقدّم
            </button>
          </div>
          {!owned && (
            <label className="stock-search">
              <Search size={19} />
              <input
                aria-label="دور على شركة"
                type="search"
                placeholder="اسم الشركة، القطاع أو الرمز"
                value={query}
                onFocus={() => choose("browse")}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          )}
          <small className="data-stamp">
            {!owned && "عدّت فحص التدريب · "}
            {label}
          </small>
          {owned ? (
            <>
              {problems || !account ? (
                <p>الحساب مش متاح دلوقتي.</p>
              ) : !positions.length ? (
                <div className="no-shares">
                  <Wallet />
                  <b>{real ? "لسه ما سجّلتش أسهم" : "رصيدك كله كاش"}</b>
                  {real ? (
                    <a className="book-action" href="#portfolio">
                      سجّل أسهمك
                    </a>
                  ) : (
                    <button className="book-action" onClick={() => choose("browse")}>
                      استكشف الشركات
                    </button>
                  )}
                </div>
              ) : (
                positions.map((p) => {
                  const s = byTicker.get(p.ticker),
                    price = s?.financials.price_egp;
                  return (
                    <button className="stock-row" key={p.ticker} disabled={!s} onClick={() => s && select(s)}>
                      <span>
                        <b>{s?.name_ar ?? p.ticker}</b>
                        <small>
                          {p.ticker} · {hidden ? "••••" : fmt(p.shares)} سهم
                        </small>
                      </span>
                      <span className="row-price">
                        {money(price ? price * p.shares : null)}
                        {price && !hidden ? (
                          <small>غير محقق {delta((price - p.avg_buy_price) * p.shares)} ج.م</small>
                        ) : null}
                      </span>
                      <ChevronLeft size={16} />
                    </button>
                  );
                })
              )}
              {positions.length > 0 && !real && (
                <a className="book-link" href="#paper//account">
                  إدارة وبيع أسهم التدريب
                  <ChevronLeft />
                </a>
              )}
            </>
          ) : (
            <>
              {matches.length === 0 && <p>مفيش شركة مطابقة عدّت الفحص.</p>}
              {matches.map((s) => {
                const Icon = mark(s.sector_ar),
                  trend = priceTrend(s, data, dates),
                  pct = s.financials.change_pct;
                return (
                  <button className="stock-row" key={s.ticker} onClick={() => select(s)}>
                    <span className={"sector-symbol tint-" + (s.sector_ar.length % 4)}>
                      <Icon size={21} />
                    </span>
                    <span className="company-title">
                      <b>{s.name_ar}</b>
                      <small>
                        {s.ticker} · {s.sector_ar}
                      </small>
                    </span>
                    {trend ? (
                      <span className="quote-trend">
                        <Line mini values={trend.values} />
                        <small>{trend.label}</small>
                      </span>
                    ) : (
                      <PriceRange stock={s} />
                    )}
                    <span className="row-price">
                      {s.financials.price_egp ? <Money value={s.financials.price_egp} /> : "غير متاح"}
                      {pct != null ? <small>{delta(pct)}٪</small> : null}
                    </span>
                    <ChevronLeft size={16} />
                  </button>
                );
              })}
              <details className="definition">
                <summary>
                  عن الأسعار والفحص
                  <ChevronDown size={15} />
                </summary>
                آخر أسعار متاحة وممكن تكون قديمة. النسبة لتغيّر آخر جلسة متاحة. النقطة بتوضح السعر بين أقل
                وأعلى سعر في 52 أسبوع. الخط المتعرّج للإقفالات المتاحة. فحص دفتر تعليمي، مش فتوى أو توصية.
              </details>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
