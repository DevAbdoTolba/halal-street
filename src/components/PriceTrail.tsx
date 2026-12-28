import { useEffect, useId, useMemo, useState } from "react";
import { MoveHorizontal } from "lucide-react";
import snapshot from "../../data/egx_closes.json";
import { closes, priceWindow, type Close } from "@/lib/price-trail";

const dates = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const day = (iso: string) => dates.format(new Date(iso));
const price = (value: number) =>
  value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
const ranges = [5, 22, 66, 0];
export function PriceTrail({ ticker, bars }: { ticker: string; bars?: Close[] }) {
  const [fetched, save] = useState<{ symbol: string; bars: Close[] }>();
  const [range, setRange] = useState(22);
  const [cursor, inspect] = useState<number | null>(null);
  const fill = useId();
  useEffect(() => {
    if (bars) return;
    const request = new AbortController();
    void fetch("/api/ohlc?symbol=" + encodeURIComponent(ticker), { signal: request.signal })
      .then(async (r) => (r.ok ? (await r.json()).bars : null))
      .then((rows) => {
        if (!request.signal.aborted && rows?.length > 1) save({ symbol: ticker, bars: rows });
      })
      .catch(() => {
        /* Keep the dated on-device series if updates are unavailable. */
      });
    return () => request.abort();
  }, [ticker, bars]);
  const saved = useMemo(
    () => closes(snapshot.dates, (snapshot.closes as Record<string, (number | null)[]>)[ticker]),
    [ticker],
  );
  const remote = bars ?? (fetched?.symbol === ticker ? fetched.bars : []);
  const daily = remote.length > 1 && remote[remote.length - 1].time >= (saved.at(-1)?.time ?? "");
  const history = daily ? remote : saved;
  const span = history.length > range ? range : 0;
  const series = useMemo(() => priceWindow(history, span), [history, span]);
  if (!series) return <p className="hint">محتاجين سعر إقفال جلستين على الأقل عشان نعرض حركة السهم.</p>;
  const { points, low, high } = series;
  const last = points.length - 1;
  const i = cursor == null ? last : Math.min(last, cursor);
  const point = points[i];
  const path = points.map((p) => p.x.toFixed(3) + "," + p.y.toFixed(3)).join(" ");
  const direction = points[last].change < 0 ? "down" : "up";
  const value = day(point.time) + " · " + price(point.close) + " ج.م";
  return (
    <section className={"price-trail " + direction} aria-label={"تاريخ سعر " + ticker}>
      <div className="trail-head">
        <div>
          <small>إقفال {day(point.time)}</small>
          <strong>
            <bdi dir="ltr">{price(point.close)}</bdi> ج.م
          </strong>
        </div>
        <div>
          <small>من أول الفترة</small>
          <bdi dir="ltr">
            {point.change > 0 ? "+" : ""}
            {point.change.toFixed(2)}%
          </bdi>
        </div>
      </div>
      <div className="price-surface" dir="ltr">
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" key={span}>
          <defs>
            <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".26" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <path d={"M0 100 L" + path + " L100 100 Z"} fill={"url(#" + fill + ")"} />
          <polyline
            points={path}
            vectorEffect="non-scaling-stroke"
            strokeWidth="2.4"
            stroke="currentColor"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
        <i style={{ left: point.x + "%" }} />
        <b style={{ left: point.x + "%", top: point.y + "%" }} />
        <input
          aria-label={"استكشف إقفالات " + ticker}
          type="range"
          min={0}
          max={last}
          value={i}
          aria-valuetext={value}
          onChange={(e) => inspect(+e.target.value)}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse" && !e.buttons) {
              const box = e.currentTarget.getBoundingClientRect();
              inspect(Math.round(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * last));
            }
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") inspect(null);
          }}
        />
      </div>
      <div className="trail-dates" dir="ltr">
        <span dir="rtl">{day(points[0].time)}</span>
        <span dir="rtl">{day(points[last].time)}</span>
      </div>
      <div className="trail-range" aria-label="عدد الجلسات">
        {ranges
          .filter((n) => n < history.length)
          .map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={span === n}
              onClick={() => {
                setRange(n);
                inspect(null);
              }}
            >
              {n ? n + " " + (n === 5 ? "جلسات" : "جلسة") : "الكل"}
            </button>
          ))}
      </div>
      <div className="trail-tip">
        <MoveHorizontal size={15} /> اسحب على الخط لمعرفة السعر يوم بيوم
      </div>
      <details>
        <summary>
          أقل إقفال {price(low)} · أعلى إقفال {price(high)}
        </summary>
        <p>
          كل نقطة هي سعر السهم بالجنيه في نهاية جلسة. النسبة بتقارن اليوم اللي اخترته بأول يوم ظاهر، من غير
          توزيعات أو رسوم. سعر الأمر التدريبي ثابت وأنت بتستكشف.
        </p>
        <a
          target="_blank"
          rel="noreferrer"
          href={
            daily
              ? "https://finance.yahoo.com/quote/" + encodeURIComponent(ticker) + ".CA/history/"
              : snapshot.source.replace("{ticker}", ticker)
          }
        >
          المصدر · {daily ? "Yahoo Finance" : "Stock Analysis"} · بيانات مؤجلة ↗
        </a>
      </details>
    </section>
  );
}
