export type Close = { time: string; close: number };
export function closes(dates: string[], values: (number | null)[] = []): Close[] {
  return dates.flatMap((time, i) => {
    const close = values[i];
    return close !== null && Number.isFinite(close) && close > 0 ? [{ time, close }] : [];
  });
}

// Compare equal numbers of trading sessions, skipping holidays and unavailable closes.
export function priceWindow(bars: Close[], sessions: number) {
  const rows = bars.slice(-sessions);
  if (rows.length < 2) return null;
  const values = rows.map((p) => p.close);
  const low = Math.min(...values),
    high = Math.max(...values);
  const y = (v: number) => (high === low ? 50 : 94 - (88 * (v - low)) / (high - low));
  const points = rows.map(({ time, close }, i) => ({
    time,
    close,
    x: (i / (rows.length - 1)) * 100,
    y: y(close),
    change: 100 * (close / values[0] - 1),
  }));
  return { points, low, high };
}
