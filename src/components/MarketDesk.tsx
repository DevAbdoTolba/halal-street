"use client";

import { PriceTrail } from "@/components/PriceTrail";
import { useEffect, useMemo, useState } from "react";
import { eligible } from "@/lib/criteria";
import { MarketChart } from "@/components/MarketChart";
import { formatNumber, formatPct } from "@/lib/format";
import { migrateLegacyStorage } from "@/lib/storage-migrate";
import type { OhlcBar } from "@/lib/chart-math";
import type { Stock } from "@/lib/types";

type Quote = {
  symbol: string;
  label: string;
  price: number | null;
  changePct: number | null;
  currency: string | null;
  asOf: string | null;
  source: string;
  note: string;
  historyAvailable: boolean;
};

type NewsItem = { title: string; source: string; publishedAt: string | null; url: string };
type DeskView = "chart" | "gold" | "news" | "notes";
type JournalRow = { id: string; symbol: string; body: string; at: string };
type OpinionRow = { id: string; symbol: string; stance: string; body: string; at: string };
type AlertRow = { id: string; symbol: string; direction: "above" | "below"; price: number };

const JOURNAL_KEY = "daftar-journal";
const OPINION_KEY = "daftar-opinions";
const ALERT_KEY = "daftar-alerts";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function MarketDesk({
  stocks,
  initialSymbol,
  goldLocal,
}: {
  stocks: Stock[];
  initialSymbol: string;
  goldLocal: { gold_24k_egp_per_gram: number; gold_21k_egp_per_gram: number; usd_egp_rate: number };
}) {
  const [advanced, expand] = useState(false);
  const [view, setView] = useState<DeskView>(initialSymbol === "XAUUSD" ? "gold" : "chart");
  const [symbol, setSymbol] = useState(initialSymbol || "COMI");
  const [query, setQuery] = useState("");
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [gold, setGold] = useState<Quote | null>(null);
  const [bars, setBars] = useState<OhlcBar[]>([]);
  const [style, setStyle] = useState<"candle" | "line">("candle");
  const [note, setNote] = useState("");
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [monthly, setMonthly] = useState<Array<{ time: string; close: number }>>([]);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pro, setPro] = useState(false);
  const [indicators, setIndicators] = useState({ ma20: true, ma50: true, rsi: true, volume: true });
  const [news, setNews] = useState<NewsItem[]>([]);
  const [newsNote, setNewsNote] = useState("");
  const [journal, setJournal] = useState<JournalRow[]>([]);
  const [opinions, setOpinions] = useState<OpinionRow[]>([]);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [journalText, setJournalText] = useState("");
  const [opinionText, setOpinionText] = useState("");
  const [stance, setStance] = useState("محايد");
  const [alertPrice, setAlertPrice] = useState("");
  const [alertDir, setAlertDir] = useState<"above" | "below">("above");
  const [halalOnly, setHalalOnly] = useState(false);

  useEffect(() => {
    setSymbol(initialSymbol || "COMI");
    if (initialSymbol === "XAUUSD") setView("gold");
  }, [initialSymbol]);

  useEffect(() => {
    migrateLegacyStorage();
    setJournal(readJson(JOURNAL_KEY, []));
    setOpinions(readJson(OPINION_KEY, []));
    setAlerts(readJson(ALERT_KEY, []));
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadBoard() {
      const response = await fetch("/api/market-board");
      if (!response.ok || cancelled) return;
      const data = await response.json();
      if (cancelled) return;
      setQuotes(data.quotes ?? []);
      setGold(data.gold ?? null);
    }
    void loadBoard().catch(() => {
      /* Other tools still use the local market snapshot. */
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadSeries() {
      setLoading(true);
      setBars([]);
      setMonthly([]);
      setError("");
      try {
        const response = await fetch(`/api/ohlc?symbol=${encodeURIComponent(symbol)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "تعذر جلب الرسم");
        if (cancelled) return;
        setBars(data.bars ?? []);
        setStyle(data.style === "line" ? "line" : "candle");
        setNote(data.note ?? "");
        setFetchedAt(data.fetchedAt ?? null);
        setMonthly(data.monthly ?? []);
      } catch {
        if (!cancelled) setError("مش قادرين نحمّل الرسم من مصدر الأسعار دلوقتي.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadSeries();
    return () => {
      cancelled = true;
    };
  }, [symbol, retry]);

  useEffect(() => {
    if (view !== "news") return;
    let cancelled = false;
    void fetch("/api/news")
      .then((response) => response.json())
      .then((data) => {
        if (cancelled) return;
        setNews(data.items ?? []);
        setNewsNote(data.note ?? "");
      })
      .catch(() => {
        if (!cancelled) setNewsNote("الأخبار غير متاحة الآن.");
      });
    return () => {
      cancelled = true;
    };
  }, [view]);

  const choices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stocks.filter((stock) => {
      if (halalOnly && stock.shariah_status !== "halal") return false;
      if (!q) return true;
      return stock.ticker.toLowerCase().includes(q) || stock.name_ar.includes(query.trim());
    });
  }, [stocks, query, halalOnly]);

  const movers = useMemo(() => {
    return [...stocks]
      .filter(
        (stock) => stock.financials.change_pct != null && (!halalOnly || stock.shariah_status === "halal"),
      )
      .sort((a, b) => Math.abs(b.financials.change_pct ?? 0) - Math.abs(a.financials.change_pct ?? 0))
      .slice(0, 6);
  }, [stocks, halalOnly]);

  const selectedStock = stocks.find((stock) => stock.ticker === symbol);

  const fired = alerts.filter((alert) => {
    const price = stocks.find((stock) => stock.ticker === alert.symbol)?.financials.price_egp;
    if (price == null) return false;
    return alert.direction === "above" ? price >= alert.price : price <= alert.price;
  });

  function openSymbol(next: string, nextView: DeskView = "chart") {
    if (symbol !== next) {
      setBars([]);
      setError("");
      expand(false);
    }
    setSymbol(next);
    setView(nextView);
    setPro(false);
  }

  function saveJournal() {
    const body = journalText.trim();
    if (!body) return;
    const next = [{ id: crypto.randomUUID(), symbol, body, at: new Date().toISOString() }, ...journal].slice(
      0,
      80,
    );
    setJournal(next);
    window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(next));
    setJournalText("");
  }

  function saveOpinion() {
    const body = opinionText.trim();
    if (!body) return;
    const next = [
      { id: crypto.randomUUID(), symbol, stance, body, at: new Date().toISOString() },
      ...opinions,
    ].slice(0, 80);
    setOpinions(next);
    window.localStorage.setItem(OPINION_KEY, JSON.stringify(next));
    setOpinionText("");
  }

  function saveAlert() {
    const price = Number(alertPrice);
    if (!Number.isFinite(price) || price <= 0) return;
    const next = [{ id: crypto.randomUUID(), symbol, direction: alertDir, price }, ...alerts].slice(0, 40);
    setAlerts(next);
    window.localStorage.setItem(ALERT_KEY, JSON.stringify(next));
    setAlertPrice("");
  }

  return (
    <section className="market-desk">
      <div className="level-flex">
        <h1>حركة الأسعار</h1>
        <a className="book-link" href="#screener">
          محفظتي والأسهم
        </a>
      </div>
      <div className="segment" style={{ marginBottom: 12 }}>
        <button
          className={view === "chart" ? "on" : ""}
          type="button"
          onClick={() => openSymbol(symbol === "XAUUSD" ? "EGAL" : symbol)}
        >
          الرسم
        </button>
        <button
          className={view === "gold" ? "on" : ""}
          type="button"
          onClick={() => openSymbol("XAUUSD", "gold")}
        >
          الذهب
        </button>
        <button className={view === "news" ? "on" : ""} type="button" onClick={() => setView("news")}>
          الأخبار
        </button>
        <button className={view === "notes" ? "on" : ""} type="button" onClick={() => setView("notes")}>
          دفتري
        </button>
      </div>

      {(view === "chart" || view === "gold") && (
        <>
          {view === "chart" && (
            <div className="trail-picker">
              <select
                value={symbol}
                aria-label="اختار سهم أو مؤشر"
                onChange={(e) => openSymbol(e.target.value)}
              >
                {stocks.map((s) => (
                  <option key={s.ticker} value={s.ticker}>
                    {s.name_ar} · {s.ticker}
                  </option>
                ))}
                {quotes
                  .filter((q) => q.historyAvailable)
                  .map((q) => (
                    <option key={q.symbol} value={q.symbol}>
                      {q.label}
                    </option>
                  ))}
              </select>
              <details>
                <summary>بحث وتصفية</summary>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="اسم الشركة أو الرمز"
                />
                <label className="check">
                  <input
                    type="checkbox"
                    checked={halalOnly}
                    onChange={(e) => setHalalOnly(e.target.checked)}
                  />{" "}
                  المتوافق فقط
                </label>
                {!choices.length && <p>مفيش سهم بالاسم ده</p>}
                <div className="chip-row">
                  {choices.slice(0, 5).map((s) => (
                    <button
                      key={s.ticker}
                      onClick={(e) => {
                        openSymbol(s.ticker);
                        setQuery("");
                        e.currentTarget.closest("details")?.removeAttribute("open");
                      }}
                    >
                      {s.ticker}
                    </button>
                  ))}
                </div>
              </details>
            </div>
          )}
          {view === "gold" && (
            <div className="gold-note">
              <h2>الذهب</h2>
              <p>
                {gold?.price != null && <>السعر الفوري {formatNumber(gold.price)} دولار للأونصة. </>}
                الذهب المحلي الموثق: عيار 24 {formatNumber(goldLocal.gold_24k_egp_per_gram)} جنيه للجرام،
                وعيار 21 {formatNumber(goldLocal.gold_21k_egp_per_gram)} جنيه للجرام.
              </p>
              <p className="hint">
                حيازة الذهب الحلال تكون بالقبض يداً بيد وتسوية فورية. صفحة السعر هنا للمتابعة فقط، وليست ذهباً
                ورقياً ولا عقداً ولا منتجاً بفائدة.
              </p>
              {monthly.length > 0 && (
                <p className="hint">
                  آخر سعر شهري منشور في سلسلة البنك الدولي: {formatNumber(monthly[monthly.length - 1].close)}{" "}
                  بتاريخ {monthly[monthly.length - 1].time.slice(0, 7)}. هذه سلسلة شهرية أطول، وليست شموعاً
                  يومية.
                </p>
              )}
            </div>
          )}
          {selectedStock && (
            <div className="trail-panel">
              <PriceTrail key={symbol} ticker={symbol} bars={bars} />
              {eligible(selectedStock) && (selectedStock.financials.price_egp ?? 0) > 0 && (
                <a className="book-action" href={"#paper/" + symbol}>
                  جرّب تداول {symbol}
                </a>
              )}
            </div>
          )}
          {(!selectedStock || bars.length > 1) && (
            <details
              className="read-chart"
              open={!selectedStock || advanced}
              onToggle={(e) => expand(e.currentTarget.open)}
            >
              <summary>{selectedStock ? "الشموع والمؤشرات المتقدمة" : "رسم " + symbol}</summary>
              {loading && <p className="muted">جاري تحميل السلسلة الموثقة...</p>}
              {error && (
                <p role="status" className="error">
                  {error}{" "}
                  <button type="button" className="quiet" onClick={() => setRetry((value) => value + 1)}>
                    حاول تاني
                  </button>
                </p>
              )}
              {!loading && !error && bars.length > 1 && (!selectedStock || advanced) && (
                <MarketChart
                  symbol={symbol}
                  bars={bars}
                  style={style}
                  note={note}
                  fetchedAt={fetchedAt}
                  pro={pro}
                  onPro={setPro}
                  indicators={indicators}
                  onIndicators={setIndicators}
                />
              )}
              {!error && !loading && bars.length < 2 && <p>المصدر مش موفّر سجل كافي للرسم.</p>}
              <p>
                الشمعة بتوضح سعر بداية الجلسة ونهايتها، وطرفيها أعلى وأقل سعر. المتوسط بيلخّص الفترة اللي فاتت.
              </p>
            </details>
          )}
          {view === "chart" && (
            <details className="movers">
              <summary>أكبر تحرّكات الجلسة</summary>
              <h2>حركة الجلسة</h2>
              <p className="hint">
                ترتيب وصفي حسب التغير الظاهر في البيانات المعروضة. ليس اكتشاف فرص ولا توصية.
              </p>
              <div className="chip-row">
                {movers.map((stock) => (
                  <button key={stock.ticker} type="button" onClick={() => openSymbol(stock.ticker)}>
                    {stock.ticker} {formatPct(stock.financials.change_pct)}
                  </button>
                ))}
              </div>
            </details>
          )}
        </>
      )}

      {view === "news" && (
        <div className="news-list">
          <h2>أخبار منشورة</h2>
          <p className="hint">{newsNote || "جاري جلب العناوين..."}</p>
          {news.length === 0 && <p className="muted">لا توجد عناوين معروضة.</p>}
          {news.map((item) => (
            <article key={item.url} className="news-item">
              <a href={item.url} target="_blank" rel="noreferrer">
                {item.title}
              </a>
              <p className="hint">
                {item.source}
                {item.publishedAt ? ` · ${item.publishedAt}` : ""}
              </p>
            </article>
          ))}
          <h2>ملخص العناوين</h2>
          <p className="hint">
            ملخص داخل الدفتر من نفس العناوين المنشورة. لا يوجد اشتراك بريدي ولا تحصيل رسوم.
          </p>
          <ul>
            {news.slice(0, 5).map((item) => (
              <li key={`digest-${item.url}`}>{item.title}</li>
            ))}
          </ul>
        </div>
      )}

      {view === "notes" && (
        <div className="notes-desk">
          <p className="hint">
            الدفتر محفوظ على هذا الجهاز. الآراء شخصية وغير نقدية، بلا نقاط وبلا رهان. المحادثة العامة غير
            متاحة هنا.
          </p>
          {fired.length > 0 && (
            <p className="hint">
              تنبيه سعري تحقق على السعر الظاهر:{" "}
              {fired.map((item) => `${item.symbol} ${item.price}`).join("، ")}
            </p>
          )}
          <label>
            ملاحظة على {symbol}
            <textarea value={journalText} onChange={(event) => setJournalText(event.target.value)} />
          </label>
          <button className="primary" type="button" onClick={saveJournal}>
            حفظ في الجورنال
          </button>
          <div className="stack">
            {journal.map((row) => (
              <p key={row.id} className="hint">
                {row.symbol}: {row.body}
              </p>
            ))}
          </div>
          <label>
            رأي غير نقدي
            <select value={stance} onChange={(event) => setStance(event.target.value)}>
              <option>محايد</option>
              <option>أميل للصعود</option>
              <option>أميل للهبوط</option>
            </select>
          </label>
          <textarea
            value={opinionText}
            onChange={(event) => setOpinionText(event.target.value)}
            placeholder="اكتب سبب الرأي. بلا نقاط وبلا مقابل."
          />
          <button className="ghost" type="button" onClick={saveOpinion}>
            حفظ الرأي
          </button>
          <div className="stack">
            {opinions.map((row) => (
              <p key={row.id} className="hint">
                {row.symbol} · {row.stance}: {row.body}
              </p>
            ))}
          </div>
          <div className="form-grid">
            <label>
              تنبيه إذا صار السعر
              <select
                value={alertDir}
                onChange={(event) => setAlertDir(event.target.value as "above" | "below")}
              >
                <option value="above">أعلى من</option>
                <option value="below">أدنى من</option>
              </select>
            </label>
            <label>
              السعر
              <input value={alertPrice} onChange={(event) => setAlertPrice(event.target.value)} />
            </label>
          </div>
          <button className="ghost" type="button" onClick={saveAlert}>
            حفظ التنبيه على هذا الجهاز
          </button>
          <div className="stack">
            {alerts.map((row) => (
              <p key={row.id} className="hint">
                {row.symbol} {row.direction === "above" ? "أعلى من" : "أدنى من"} {row.price}
              </p>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
