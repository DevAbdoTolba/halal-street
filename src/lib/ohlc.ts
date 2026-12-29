import { sql } from "./db";
import { ensureReady, listStocks } from "./ready";
import type { OhlcBar } from "./chart-math";

export type MarketQuote = {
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

export type SeriesPayload = {
  symbol: string;
  bars: OhlcBar[];
  monthly: Array<{ time: string; close: number }>;
  style: "candle" | "line";
  source: string;
  fetchedAt: string | null;
  note: string;
  delayed: true;
};

type YahooChart = {
  chart?: {
    result?: Array<{
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
    error?: { description?: string } | null;
  };
};

const INDEXES: Array<{ symbol: string; yahoo: string; label: string }> = [
  { symbol: "EGX30", yahoo: "^CASE30", label: "مؤشر EGX30" },
  { symbol: "EGX33", yahoo: "^SHARIAH.CA", label: "مؤشر EGX33" },
  { symbol: "EGX70", yahoo: "", label: "مؤشر EGX70" },
  { symbol: "EGX100", yahoo: "", label: "مؤشر EGX100" },
];

const GOLD_HISTORY_START = "2024-06-01";

const marketGate = globalThis as unknown as {
  ohlcRefreshTimes?: number[];
  ohlcInflight?: Map<string, Promise<unknown>>;
  goldMonthlyCache?: { at: number; rows: Array<{ time: string; close: number }> };
};

function claimUpstreamRefresh(): boolean {
  const now = Date.now();
  const recent = (marketGate.ohlcRefreshTimes ?? []).filter((stamp) => now - stamp < 60_000);
  if (recent.length >= 8) {
    marketGate.ohlcRefreshTimes = recent;
    return false;
  }
  recent.push(now);
  marketGate.ohlcRefreshTimes = recent;
  return true;
}

async function once<T>(key: string, work: () => Promise<T>): Promise<T> {
  marketGate.ohlcInflight ??= new Map();
  const existing = marketGate.ohlcInflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const pending = work().finally(() => {
    marketGate.ohlcInflight?.delete(key);
  });
  marketGate.ohlcInflight.set(key, pending);
  return pending;
}

function dayFromUnix(ts: number): string {
  return new Date(ts * 1000).toISOString().slice(0, 10);
}

function finite(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function eachDate(start: string, end: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (cursor <= last) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

async function mapPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let index = 0;
  async function run() {
    while (index < items.length) {
      const current = items[index];
      index += 1;
      await worker(current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
}

export async function fetchYahooDaily(symbol: string): Promise<OhlcBar[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=10y`;
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Yahoo ${symbol}: HTTP ${response.status}`);
  const data = (await response.json()) as YahooChart;
  const result = data.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const quote = result?.indicators?.quote?.[0];
  const bars: OhlcBar[] = [];
  for (let i = 0; i < timestamps.length; i += 1) {
    const open = quote?.open?.[i];
    const high = quote?.high?.[i];
    const low = quote?.low?.[i];
    const close = quote?.close?.[i];
    if (!finite(open) || !finite(high) || !finite(low) || !finite(close) || close <= 0) continue;
    const volume = quote?.volume?.[i];
    bars.push({
      time: dayFromUnix(timestamps[i]),
      open,
      high,
      low,
      close,
      volume: finite(volume) ? volume : null,
    });
  }
  if (bars.length === 0) throw new Error(data.chart?.error?.description || `Yahoo ${symbol}: لا توجد شموع يومية`);
  return bars;
}

async function saveBars(symbol: string, bars: OhlcBar[], source: string) {
  // One round trip per symbol, even when the provider returns ten years of sessions.
  const unique = new Map(bars.map((bar) => [bar.time, bar]));
  if (!unique.size) return;
  await sql(
    `insert into ohlc_bars (symbol, timeframe, bar_time, open, high, low, close, volume, source, fetched_at)
     select $1, 'D', b."time", b.open, b.high, b.low, b.close, b.volume, $2, now()
       from jsonb_to_recordset($3::jsonb) as b("time" text, open float8, high float8, low float8, close float8, volume float8)
     on conflict (symbol, timeframe, bar_time) do update set
       open = excluded.open, high = excluded.high, low = excluded.low, close = excluded.close,
       volume = excluded.volume, source = excluded.source, fetched_at = now()`,
    [symbol, source, JSON.stringify([...unique.values()])],
  );
}

async function readBars(symbol: string): Promise<OhlcBar[]> {
  const rows = await sql<{
    bar_time: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number | null;
  }>("select bar_time, open, high, low, close, volume from ohlc_bars where symbol = $1 and timeframe = 'D' order by bar_time asc", [
    symbol,
  ]);
  return rows.map((row) => ({
    time: row.bar_time,
    open: Number(row.open),
    high: Number(row.high),
    low: Number(row.low),
    close: Number(row.close),
    volume: row.volume == null ? null : Number(row.volume),
  }));
}

async function lastFetch(symbol: string): Promise<string | null> {
  const stamp = await sql<{ fetched_at: string | Date }>(
    "select fetched_at from ohlc_bars where symbol = $1 order by fetched_at desc limit 1",
    [symbol],
  );
  return stamp[0]?.fetched_at ? new Date(stamp[0].fetched_at).toISOString() : null;
}

async function saveQuote(quote: MarketQuote) {
  await sql(
    `insert into market_quotes (symbol, payload, fetched_at) values ($1, $2::jsonb, now())
     on conflict (symbol) do update set payload = excluded.payload, fetched_at = now()`,
    [quote.symbol, JSON.stringify(quote)],
  );
}

async function readQuote(symbol: string): Promise<MarketQuote | null> {
  const rows = await sql<{ payload: MarketQuote | string }>("select payload from market_quotes where symbol = $1", [symbol]);
  if (!rows[0]) return null;
  return typeof rows[0].payload === "string" ? (JSON.parse(rows[0].payload) as MarketQuote) : rows[0].payload;
}

function yahooForCacheSymbol(symbol: string): string | null {
  if (symbol === "EGX30") return "^CASE30";
  if (symbol === "EGX33") return "^SHARIAH.CA";
  if (symbol === "EGX70" || symbol === "EGX100" || symbol === "XAUUSD") return null;
  return symbol;
}

export async function getStockSeries(yahooSymbol: string): Promise<SeriesPayload> {
  await ensureReady();
  const cached = await readBars(yahooSymbol);
  const fetchedAt = await lastFetch(yahooSymbol);
  const ageMs = fetchedAt ? Date.now() - Date.parse(fetchedAt) : Number.POSITIVE_INFINITY;
  if (cached.length > 1 && ageMs < 6 * 60 * 60 * 1000) {
    return {
      symbol: yahooSymbol,
      bars: cached,
      monthly: [],
      style: "candle",
      source: "Yahoo Finance",
      fetchedAt,
      note: "شموع يومية مؤجلة من Yahoo Finance. الشموع داخل اليوم غير متاحة لأن المصدر لا ينشرها لهذه الأسهم.",
      delayed: true,
    };
  }
  if (!claimUpstreamRefresh()) {
    if (cached.length > 0) {
      return {
        symbol: yahooSymbol,
        bars: cached,
        monthly: [],
        style: "candle",
        source: "Yahoo Finance",
        fetchedAt,
        note: "المعروض من آخر حفظ. التحديث الخارجي مؤجل الآن.",
        delayed: true,
      };
    }
    throw new Error("تعذر جلب الشموع الآن");
  }
  try {
    const bars = await once(`stock:${yahooSymbol}`, () => fetchYahooDaily(yahooSymbol));
    if (bars.length > 1) await saveBars(yahooSymbol, bars, "Yahoo Finance");
    const stored = bars.length > 1 ? bars : await readBars(yahooSymbol);
    return {
      symbol: yahooSymbol,
      bars: stored,
      monthly: [],
      style: "candle",
      source: "Yahoo Finance",
      fetchedAt: new Date().toISOString(),
      note: "شموع يومية مؤجلة من Yahoo Finance. الشموع داخل اليوم غير متاحة لأن المصدر لا ينشرها لهذه الأسهم.",
      delayed: true,
    };
  } catch (error) {
    if (cached.length > 0) {
      return {
        symbol: yahooSymbol,
        bars: cached,
        monthly: [],
        style: "candle",
        source: "Yahoo Finance",
        fetchedAt,
        note: error instanceof Error ? `تعذر التحديث الآن. المعروض من آخر حفظ. ${error.message}` : "تعذر التحديث الآن.",
        delayed: true,
      };
    }
    throw error;
  }
}

async function fetchGoldDay(date: string): Promise<number | null> {
  const urls = [
    `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/xau.min.json`,
    `https://${date}.currency-api.pages.dev/v1/currencies/xau.min.json`,
  ];
  for (const url of urls) {
    try {
      const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!response.ok) continue;
      const data = (await response.json()) as { date?: string; xau?: { usd?: number } };
      const price = data.xau?.usd;
      if (finite(price) && price > 0) return price;
    } catch {
      // Try the mirror.
    }
  }
  return null;
}

async function fetchWorldBankMonthly(): Promise<Array<{ time: string; close: number }>> {
  if (marketGate.goldMonthlyCache && Date.now() - marketGate.goldMonthlyCache.at < 12 * 60 * 60 * 1000) {
    return marketGate.goldMonthlyCache.rows;
  }
  if (!claimUpstreamRefresh()) return marketGate.goldMonthlyCache?.rows ?? [];
  const response = await fetch("https://raw.githubusercontent.com/datasets/gold-prices/master/data/monthly.csv", {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) return [];
  const text = await response.text();
  const rows: Array<{ time: string; close: number }> = [];
  for (const line of text.split(/\r?\n/).slice(1)) {
    const [month, priceText] = line.split(",");
    const price = Number(priceText);
    if (!month || !/^\d{4}-\d{2}$/.test(month) || !finite(price) || price <= 0) continue;
    rows.push({ time: `${month}-01`, close: price });
  }
  marketGate.goldMonthlyCache = { at: Date.now(), rows };
  return rows;
}

async function refreshGoldHistory(recentOnly = false): Promise<OhlcBar[]> {
  const cached = await readBars("XAUUSD");
  const have = new Set(cached.map((bar) => bar.time));
  const end = new Date().toISOString().slice(0, 10);
  const start = recentOnly
    ? new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    : GOLD_HISTORY_START;
  const missing = eachDate(start < GOLD_HISTORY_START ? GOLD_HISTORY_START : start, end).filter((date) => !have.has(date));
  const fresh: OhlcBar[] = [];
  await mapPool(missing, 8, async (date) => {
    const price = await fetchGoldDay(date);
    if (price == null) return;
    fresh.push({ time: date, open: price, high: price, low: price, close: price, volume: null });
  });
  if (fresh.length > 0) await saveBars("XAUUSD", fresh, "currency-api daily XAU");
  return readBars("XAUUSD");
}

async function fetchGoldSpot(): Promise<MarketQuote> {
  const response = await fetch("https://api.gold-api.com/price/XAU", {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`gold-api HTTP ${response.status}`);
  const data = (await response.json()) as { price?: number; updatedAt?: string; currency?: string };
  if (!finite(data.price) || data.price <= 0) throw new Error("سعر الذهب الفوري غير متاح");
  const asOf = data.updatedAt ?? new Date().toISOString();
  const previous = await readQuote("XAUUSD");
  const changePct =
    previous?.price && previous.price > 0 ? ((data.price - previous.price) / previous.price) * 100 : null;
  const quote: MarketQuote = {
    symbol: "XAUUSD",
    label: "الذهب الفوري",
    price: data.price,
    changePct,
    currency: data.currency ?? "USD",
    asOf,
    source: "gold-api.com",
    note: "سعر أونصة الذهب الفوري بالدولار. حيازة الذهب الحلال تكون بالقبض يداً بيد، وليست ذهباً ورقياً أو عقوداً آجلة.",
    historyAvailable: (await readBars("XAUUSD")).length > 1,
  };
  await saveQuote(quote);
  return quote;
}

export async function getGoldSeries(): Promise<SeriesPayload> {
  await ensureReady();
  let bars = await readBars("XAUUSD");
  const fetchedAt = await lastFetch("XAUUSD");
  const ageMs = fetchedAt ? Date.now() - Date.parse(fetchedAt) : Number.POSITIVE_INFINITY;
  if (bars.length < 30 || ageMs > 12 * 60 * 60 * 1000) {
    if (claimUpstreamRefresh()) {
      try {
        bars = await once("gold-history", () => refreshGoldHistory(bars.length >= 30));
      } catch {
        // Keep whatever daily points were already saved.
      }
    }
  }
  let monthly: Array<{ time: string; close: number }> = [];
  try {
    monthly = await fetchWorldBankMonthly();
  } catch {
    monthly = [];
  }
  return {
    symbol: "XAUUSD",
    bars,
    monthly,
    style: "line",
    source: "currency-api daily XAU + gold-api spot",
    fetchedAt: (await lastFetch("XAUUSD")) ?? new Date().toISOString(),
    note:
      bars.length > 1
        ? "السلسلة اليومية سعر إغلاق منشور للأونصة، بلا شمعة افتتاح وأعلى وأدنى لأن المصدر لا ينشرها. السلسلة الشهرية الأطول من بيانات البنك الدولي المنشورة. ليست عقود ذهب."
        : "تعذر جلب سلسلة الذهب اليومية الآن. السعر الفوري إن ظهر فهو من مصدر منفصل.",
    delayed: true,
  };
}

async function fetchIndexQuote(item: { symbol: string; yahoo: string; label: string }): Promise<MarketQuote> {
  if (!item.yahoo) {
    const quote: MarketQuote = {
      symbol: item.symbol,
      label: item.label,
      price: null,
      changePct: null,
      currency: "EGP",
      asOf: null,
      source: "unavailable",
      note: "لا يوجد مصدر مجاني موثوق لمستوى هذا المؤشر حالياً.",
      historyAvailable: false,
    };
    await saveQuote(quote);
    return quote;
  }
  const bars = await fetchYahooDaily(item.yahoo);
  await saveBars(item.symbol, bars, "Yahoo Finance");
  const last = bars[bars.length - 1];
  const prev = bars.length > 1 ? bars[bars.length - 2] : null;
  const stored = await readBars(item.symbol);
  const quote: MarketQuote = {
    symbol: item.symbol,
    label: item.label,
    price: last.close,
    changePct: prev && prev.close > 0 ? ((last.close - prev.close) / prev.close) * 100 : null,
    currency: "EGP",
    asOf: last.time,
    source: "Yahoo Finance",
    note:
      stored.length > 1
        ? "آخر مستوى منشور، مع المستويات التي حفظها الدفتر عند التحديث."
        : "المصدر يعطي آخر مستوى فقط لهذا المؤشر، بلا سلسلة تاريخية كاملة.",
    historyAvailable: stored.length > 1,
  };
  await saveQuote(quote);
  return quote;
}

export async function getIndexSeries(symbol: string): Promise<SeriesPayload> {
  await ensureReady();
  const item = INDEXES.find((entry) => entry.symbol === symbol);
  if (!item) throw new Error("المؤشر غير مدرج");
  if (!item.yahoo) {
    return {
      symbol,
      bars: [],
      monthly: [],
      style: "line",
      source: "unavailable",
      fetchedAt: null,
      note: "لا يوجد مصدر مجاني موثوق لسلسلة هذا المؤشر.",
      delayed: true,
    };
  }
  const cachedAt = await lastFetch(symbol);
  const cacheAge = cachedAt ? Date.now() - Date.parse(cachedAt) : Number.POSITIVE_INFINITY;
  if (cacheAge > 6 * 60 * 60 * 1000 && claimUpstreamRefresh()) {
    try {
      await once(`index:${symbol}`, () => fetchIndexQuote(item));
    } catch {
      // Fall back to stored snapshots.
    }
  }
  const bars = await readBars(symbol);
  return {
    symbol,
    bars,
    monthly: [],
    style: bars.length > 1 && bars.some((bar) => bar.high !== bar.low) ? "candle" : "line",
    source: "Yahoo Finance",
    fetchedAt: await lastFetch(symbol),
    note:
      bars.length > 1
        ? "المستويات المعروضة هي ما حفظه الدفتر من المصدر عند التحديث."
        : "المصدر يعطي آخر مستوى فقط، ولا تُرسم سلسلة غير متوفرة.",
    delayed: true,
  };
}

export async function refreshMarketCache(): Promise<void> {
  await ensureReady();
  const stocks = await listStocks();
  await mapPool(stocks, 4, async (stock) => {
    const symbol = stock.yahoo_symbol || `${stock.ticker}.CA`;
    try {
      const bars = await fetchYahooDaily(symbol);
      if (bars.length > 1) await saveBars(symbol, bars, "Yahoo Finance");
    } catch {
      // Keep the previous cache when one symbol fails.
    }
  });
  for (const item of INDEXES) {
    try {
      await fetchIndexQuote(item);
    } catch {
      // Leave the previous quote in place.
    }
  }
  try {
    await fetchGoldSpot();
    await refreshGoldHistory(true);
  } catch {
    // Spot gold is optional when the free source is down.
  }
}

export async function getMarketBoard(): Promise<{ quotes: MarketQuote[]; gold: MarketQuote | null }> {
  await ensureReady();
  const quotes: MarketQuote[] = [];
  let missing = false;
  for (const item of INDEXES) {
    const cached = await readQuote(item.symbol);
    if (cached) quotes.push(cached);
    else missing = true;
  }
  let gold = await readQuote("XAUUSD");
  if (!gold) missing = true;
  if (missing && claimUpstreamRefresh()) {
    await once("market-board", async () => {
      for (const item of INDEXES) {
        if (await readQuote(item.symbol)) continue;
        try {
          await fetchIndexQuote(item);
        } catch {
          // Leave the quote empty when the source fails.
        }
      }
      if (!(await readQuote("XAUUSD"))) {
        try {
          await fetchGoldSpot();
        } catch {
          // Spot gold stays unavailable until a later refresh.
        }
      }
    });
    quotes.length = 0;
    for (const item of INDEXES) {
      const cached = await readQuote(item.symbol);
      quotes.push(
        cached ?? {
          symbol: item.symbol,
          label: item.label,
          price: null,
          changePct: null,
          currency: "EGP",
          asOf: null,
          source: "unavailable",
          note: "تعذر جلب هذا المؤشر الآن.",
          historyAvailable: false,
        },
      );
    }
    gold = await readQuote("XAUUSD");
  } else if (missing) {
    for (const item of INDEXES) {
      if (quotes.some((quote) => quote.symbol === item.symbol)) continue;
      quotes.push({
        symbol: item.symbol,
        label: item.label,
        price: null,
        changePct: null,
        currency: "EGP",
        asOf: null,
        source: "unavailable",
        note: "تعذر جلب هذا المؤشر الآن.",
        historyAvailable: false,
      });
    }
  }
  return { quotes, gold };
}

export function cacheSymbolForRequest(requested: string, yahooSymbol?: string | null): string {
  const symbol = requested.trim().toUpperCase();
  if (symbol === "XAUUSD" || symbol === "EGX30" || symbol === "EGX33" || symbol === "EGX70" || symbol === "EGX100") {
    return symbol;
  }
  return yahooSymbol || symbol;
}

export { yahooForCacheSymbol };
