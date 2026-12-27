export type OhlcBar = {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
};

export function sma(values: number[], period: number): Array<number | null> {
  return values.map((_, index) => {
    if (index + 1 < period) return null;
    const slice = values.slice(index + 1 - period, index + 1);
    return slice.reduce((sum, value) => sum + value, 0) / period;
  });
}

export function rsi(values: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = values.map(() => null);
  if (values.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i += 1) {
    const change = values[i] - values[i - 1];
    if (change >= 0) gain += change;
    else loss -= change;
  }
  gain /= period;
  loss /= period;
  out[period] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (let i = period + 1; i < values.length; i += 1) {
    const change = values[i] - values[i - 1];
    gain = (gain * (period - 1) + Math.max(change, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-change, 0)) / period;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}

function weekKey(date: string): string {
  const value = new Date(`${date}T00:00:00Z`);
  const day = value.getUTCDay() || 7;
  value.setUTCDate(value.getUTCDate() - day + 1);
  return value.toISOString().slice(0, 10);
}

export function aggregateBars(bars: OhlcBar[], timeframe: "D" | "W" | "M"): OhlcBar[] {
  if (timeframe === "D") return bars;
  const groups = new Map<string, OhlcBar[]>();
  for (const bar of bars) {
    const key = timeframe === "W" ? weekKey(bar.time) : bar.time.slice(0, 7);
    const list = groups.get(key) ?? [];
    list.push(bar);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, list]) => ({
    time: timeframe === "M" ? `${key}-01` : key,
    open: list[0].open,
    high: Math.max(...list.map((bar) => bar.high)),
    low: Math.min(...list.map((bar) => bar.low)),
    close: list[list.length - 1].close,
    volume: list.every((bar) => bar.volume == null) ? null : list.reduce((sum, bar) => sum + (bar.volume ?? 0), 0),
  }));
}

export function rangeStart(range: string, lastDate: string): string | null {
  const last = new Date(`${lastDate}T00:00:00Z`);
  if (range === "All") return null;
  if (range === "YTD") return `${lastDate.slice(0, 4)}-01-01`;
  const months = range === "1M" ? 1 : range === "3M" ? 3 : range === "6M" ? 6 : range === "1Y" ? 12 : range === "5Y" ? 60 : 0;
  if (!months) return null;
  last.setUTCMonth(last.getUTCMonth() - months);
  return last.toISOString().slice(0, 10);
}

export function swingLevels(bars: OhlcBar[], lookback = 40): { support: number | null; resistance: number | null } {
  const slice = bars.slice(-lookback);
  if (slice.length < 5) return { support: null, resistance: null };
  const lows: number[] = [];
  const highs: number[] = [];
  for (let i = 2; i < slice.length - 2; i += 1) {
    const window = slice.slice(i - 2, i + 3);
    if (slice[i].low === Math.min(...window.map((bar) => bar.low))) lows.push(slice[i].low);
    if (slice[i].high === Math.max(...window.map((bar) => bar.high))) highs.push(slice[i].high);
  }
  const last = slice[slice.length - 1].close;
  const support = lows.filter((value) => value <= last).sort((a, b) => b - a)[0] ?? null;
  const resistance = highs.filter((value) => value >= last).sort((a, b) => a - b)[0] ?? null;
  return { support, resistance };
}
