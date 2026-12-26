export type YahooClose = {
  symbol: string;
  price: number;
  previousClose: number | null;
  sessionDate: string | null;
};

const SKIP_YAHOO = new Set(["GOUR", "QNBE"]);

export function skipsYahoo(ticker: string): boolean {
  return SKIP_YAHOO.has(ticker.toUpperCase());
}

export function isStaleOrasPrice(ticker: string, price: number): boolean {
  return ticker.toUpperCase() === "ORAS" && Math.abs(price - 71.05) < 0.6;
}

function roundPrice(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function fetchYahooClose(symbol: string): Promise<YahooClose> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=15d`;
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    throw new Error(`Yahoo ${symbol}: HTTP ${response.status}`);
  }
  const data = (await response.json()) as {
    chart?: {
      result?: Array<{
        timestamp?: number[];
        indicators?: { quote?: Array<{ close?: Array<number | null> }> };
      }>;
      error?: { description?: string } | null;
    };
  };
  const result = data.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  const points: Array<{ ts: number; close: number }> = [];
  for (let i = 0; i < timestamps.length; i += 1) {
    const close = closes[i];
    if (typeof close === "number" && Number.isFinite(close) && close > 0) {
      points.push({ ts: timestamps[i], close });
    }
  }
  if (points.length === 0) {
    throw new Error(data.chart?.error?.description || `Yahoo ${symbol}: لا يوجد إقفال صالح`);
  }
  const last = points[points.length - 1];
  const prev = points.length > 1 ? points[points.length - 2] : null;
  return {
    symbol,
    price: roundPrice(last.close),
    previousClose: prev ? roundPrice(prev.close) : null,
    sessionDate: new Date(last.ts * 1000).toISOString().slice(0, 10),
  };
}

export async function mapPool<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}
