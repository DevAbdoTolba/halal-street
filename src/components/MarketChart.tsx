"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { aggregateBars, rangeStart, rsi, sma, type OhlcBar } from "@/lib/chart-math";
import { migrateLegacyStorage } from "@/lib/storage-migrate";
import { track } from "@/lib/analytics-client";

type Timeframe = "D" | "W" | "M";
type RangeKey = "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "All";
type Tool = "cursor" | "trend" | "hline" | "ray" | "rect" | "fib" | "text" | "ruler";

type Point = { time: string; price: number };
type Drawing = { id: string; type: Exclude<Tool, "cursor">; a: Point; b?: Point; text?: string };

type Indicators = { ma20: boolean; ma50: boolean; rsi: boolean; volume: boolean };

const RANGES: RangeKey[] = ["1M", "3M", "6M", "YTD", "1Y", "5Y", "All"];
const FIBS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

function drawingKey(symbol: string) {
  return `daftar-drawings:${symbol}`;
}

function readDrawings(symbol: string): Drawing[] {
  migrateLegacyStorage();
  try {
    const raw = window.localStorage.getItem(drawingKey(symbol));
    return raw ? (JSON.parse(raw) as Drawing[]) : [];
  } catch {
    return [];
  }
}

export function MarketChart({
  symbol,
  bars,
  style,
  note,
  fetchedAt,
  pro,
  onPro,
  indicators,
  onIndicators,
}: {
  symbol: string;
  bars: OhlcBar[];
  style: "candle" | "line";
  note: string;
  fetchedAt: string | null;
  pro: boolean;
  onPro: (open: boolean) => void;
  indicators: Indicators;
  onIndicators: (next: Indicators) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<{
    chart: import("lightweight-charts").IChartApi;
    series: import("lightweight-charts").ISeriesApi<"Candlestick" | "Line">;
  } | null>(null);
  const [timeframe, setTimeframe] = useState<Timeframe>("D");
  const [range, setRange] = useState<RangeKey>("1Y");
  const [legend, setLegend] = useState("");
  const [tool, setTool] = useState<Tool>("cursor");
  const [magnet, setMagnet] = useState(true);
  const [locked, setLocked] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [draft, setDraft] = useState<Point | null>(null);
  const [themeTick, setThemeTick] = useState(0);
  const [assistOpen, setAssistOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [assistNote, setAssistNote] = useState("للتعليم فقط، وليست توصية شراء أو بيع.");
  const [asking, setAsking] = useState(false);

  const visible = useMemo(() => {
    if (bars.length === 0) return [];
    const start = rangeStart(range, bars[bars.length - 1].time);
    const sliced = start ? bars.filter((bar) => bar.time >= start) : bars;
    return aggregateBars(sliced.length > 0 ? sliced : bars, timeframe);
  }, [bars, range, timeframe]);

  useEffect(() => {
    setDrawings(readDrawings(symbol));
    setDraft(null);
  }, [symbol]);

  useEffect(() => {
    window.localStorage.setItem(drawingKey(symbol), JSON.stringify(drawings));
  }, [drawings, symbol]);

  useEffect(() => {
    const observer = new MutationObserver(() => setThemeTick((value) => value + 1));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || visible.length === 0) return;
    let disposed = false;
    let chart: import("lightweight-charts").IChartApi | null = null;
    const dark = document.documentElement.dataset.theme === "dark";
    const ink = dark ? "#e5e7eb" : "#0f172a";
    const grid = dark ? "#1e293b" : "#e2e8f0";
    const bg = dark ? "#11161d" : "#ffffff";

    void import("lightweight-charts").then((lc) => {
      if (disposed || !hostRef.current) return;
      chart = lc.createChart(hostRef.current, {
        autoSize: true,
        layout: { background: { color: bg }, textColor: ink, attributionLogo: true },
        grid: { vertLines: { color: grid }, horzLines: { color: grid } },
        crosshair: { mode: lc.CrosshairMode.Normal },
        rightPriceScale: { borderColor: grid },
        timeScale: { borderColor: grid, timeVisible: false },
      });
      const series =
        style === "candle"
          ? chart.addSeries(lc.CandlestickSeries, {
              upColor: "#059669",
              downColor: "#dc2626",
              borderVisible: false,
              wickUpColor: "#059669",
              wickDownColor: "#dc2626",
            })
          : chart.addSeries(lc.LineSeries, { color: "#059669", lineWidth: 2 });
      if (style === "candle") {
        series.setData(visible.map((bar) => ({ time: bar.time, open: bar.open, high: bar.high, low: bar.low, close: bar.close })));
      } else {
        series.setData(visible.map((bar) => ({ time: bar.time, value: bar.close })));
      }
      const last = visible[visible.length - 1];
      series.createPriceLine({
        price: last.close,
        color: "#059669",
        lineWidth: 1,
        lineStyle: lc.LineStyle.Dashed,
        axisLabelVisible: true,
        title: "آخر سعر",
      });
      const closes = visible.map((bar) => bar.close);
      if (indicators.ma20) {
        const line = chart.addSeries(lc.LineSeries, { color: "#d97706", lineWidth: 1, priceLineVisible: false });
        line.setData(sma(closes, 20).flatMap((value, index) => (value == null ? [] : [{ time: visible[index].time, value }])));
      }
      if (indicators.ma50) {
        const line = chart.addSeries(lc.LineSeries, { color: "#2563eb", lineWidth: 1, priceLineVisible: false });
        line.setData(sma(closes, 50).flatMap((value, index) => (value == null ? [] : [{ time: visible[index].time, value }])));
      }
      if (indicators.volume && visible.some((bar) => bar.volume != null)) {
        const volume = chart.addSeries(lc.HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "volume" }, 1);
        volume.setData(
          visible.map((bar) => ({
            time: bar.time,
            value: bar.volume ?? 0,
            color: bar.close >= bar.open ? "rgba(5,150,105,0.45)" : "rgba(220,38,38,0.45)",
          })),
        );
      }
      if (indicators.rsi) {
        const pane = indicators.volume && visible.some((bar) => bar.volume != null) ? 2 : 1;
        const rsiSeries = chart.addSeries(lc.LineSeries, { color: "#7c3aed", lineWidth: 1, priceLineVisible: false }, pane);
        const values = rsi(closes, 14);
        rsiSeries.setData(values.flatMap((value, index) => (value == null ? [] : [{ time: visible[index].time, value }])));
        rsiSeries.createPriceLine({ price: 70, color: "#94a3b8", lineWidth: 1, lineStyle: lc.LineStyle.Dashed, axisLabelVisible: true, title: "70" });
        rsiSeries.createPriceLine({ price: 30, color: "#94a3b8", lineWidth: 1, lineStyle: lc.LineStyle.Dashed, axisLabelVisible: true, title: "30" });
      }
      chart.timeScale().fitContent();
      const first = visible[visible.length - 1];
      setLegend(
        style === "candle"
          ? `ف ${first.open.toFixed(2)}  ع ${first.high.toFixed(2)}  د ${first.low.toFixed(2)}  إ ${first.close.toFixed(2)}`
          : `السعر ${first.close.toFixed(2)}`,
      );
      chart.subscribeCrosshairMove((param) => {
        const point = param.seriesData.get(series) as { open?: number; high?: number; low?: number; close?: number; value?: number } | undefined;
        if (!point) return;
        if (style === "candle" && point.open != null && point.high != null && point.low != null && point.close != null) {
          setLegend(`ف ${point.open.toFixed(2)}  ع ${point.high.toFixed(2)}  د ${point.low.toFixed(2)}  إ ${point.close.toFixed(2)}`);
        } else if (point.value != null) {
          setLegend(`السعر ${point.value.toFixed(2)}`);
        }
      });
      chartRef.current = { chart, series };
      paint();
    });

    return () => {
      disposed = true;
      chartRef.current = null;
      chart?.remove();
    };
    // paint is stable enough for redraw after chart rebuild
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, style, indicators, themeTick, pro]);

  function snap(point: Point): Point {
    if (!magnet) return point;
    const bar = visible.find((item) => item.time === point.time) ?? visible[visible.length - 1];
    if (!bar) return point;
    const choices = style === "candle" ? [bar.open, bar.high, bar.low, bar.close] : [bar.close];
    const price = choices.reduce((best, value) => (Math.abs(value - point.price) < Math.abs(best - point.price) ? value : best), choices[0]);
    return { time: bar.time, price };
  }

  function locate(event: React.MouseEvent<HTMLCanvasElement>): Point | null {
    const current = chartRef.current;
    const canvas = overlayRef.current;
    if (!current || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const time = current.chart.timeScale().coordinateToTime(x);
    const price = current.series.coordinateToPrice(y);
    if (time == null || price == null) return null;
    const day =
      typeof time === "string"
        ? time
        : typeof time === "number"
          ? new Date(time * 1000).toISOString().slice(0, 10)
          : `${time.year}-${String(time.month).padStart(2, "0")}-${String(time.day).padStart(2, "0")}`;
    return snap({ time: day, price });
  }

  function paint() {
    const canvas = overlayRef.current;
    const current = chartRef.current;
    if (!canvas || !current) return;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * window.devicePixelRatio));
    canvas.height = Math.max(1, Math.floor(rect.height * window.devicePixelRatio));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    if (hidden) return;
    const xOf = (time: string) => current.chart.timeScale().timeToCoordinate(time);
    const yOf = (price: number) => current.series.priceToCoordinate(price);
    ctx.strokeStyle = "#0f172a";
    ctx.fillStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.font = "12px Cairo, sans-serif";
    for (const drawing of drawings) {
      const x1 = xOf(drawing.a.time);
      const y1 = yOf(drawing.a.price);
      if (x1 == null || y1 == null) continue;
      if (drawing.type === "hline") {
        ctx.beginPath();
        ctx.moveTo(0, y1);
        ctx.lineTo(rect.width, y1);
        ctx.stroke();
        continue;
      }
      if (drawing.type === "text") {
        ctx.fillText(drawing.text || "", x1 + 4, y1 - 4);
        continue;
      }
      if (!drawing.b) continue;
      const x2 = xOf(drawing.b.time);
      const y2 = yOf(drawing.b.price);
      if (x2 == null || y2 == null) continue;
      if (drawing.type === "rect") {
        ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        continue;
      }
      if (drawing.type === "fib") {
        const top = Math.max(drawing.a.price, drawing.b.price);
        const bottom = Math.min(drawing.a.price, drawing.b.price);
        for (const level of FIBS) {
          const price = top - (top - bottom) * level;
          const y = yOf(price);
          if (y == null) continue;
          ctx.beginPath();
          ctx.moveTo(Math.min(x1, x2), y);
          ctx.lineTo(Math.max(x1, x2), y);
          ctx.stroke();
          ctx.fillText(level.toFixed(3), Math.max(x1, x2) + 4, y - 2);
        }
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      if (drawing.type === "ray") {
        const dx = x2 - x1 || 1;
        const dy = y2 - y1;
        const endX = dx > 0 ? rect.width : 0;
        const endY = y1 + ((endX - x1) * dy) / dx;
        ctx.lineTo(endX, endY);
      } else {
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      if (drawing.type === "ruler") {
        const change = drawing.b.price - drawing.a.price;
        const pct = drawing.a.price ? (change / drawing.a.price) * 100 : 0;
        ctx.fillText(`${change.toFixed(2)} (${pct.toFixed(2)}%)`, (x1 + x2) / 2, (y1 + y2) / 2 - 6);
      }
    }
  }

  useEffect(() => {
    paint();
    const chart = chartRef.current?.chart;
    if (!chart) return;
    const redraw = () => paint();
    chart.timeScale().subscribeVisibleLogicalRangeChange(redraw);
    window.addEventListener("resize", redraw);
    return () => {
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(redraw);
      window.removeEventListener("resize", redraw);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawings, hidden, visible, pro]);

  function onCanvasClick(event: React.MouseEvent<HTMLCanvasElement>) {
    if (!pro || locked || tool === "cursor") return;
    const point = locate(event);
    if (!point) return;
    if (tool === "hline" || tool === "text") {
      const text = tool === "text" ? window.prompt("نص الملاحظة")?.trim() : undefined;
      if (tool === "text" && !text) return;
      setDrawings((current) => [...current, { id: crypto.randomUUID(), type: tool, a: point, text }]);
      return;
    }
    if (!draft) {
      setDraft(point);
      return;
    }
    setDrawings((current) => [...current, { id: crypto.randomUUID(), type: tool, a: draft, b: point }]);
    setDraft(null);
  }

  async function exportPng() {
    const chart = chartRef.current?.chart;
    const overlay = overlayRef.current;
    if (!chart) return;
    const shot = chart.takeScreenshot();
    const canvas = document.createElement("canvas");
    canvas.width = shot.width;
    canvas.height = shot.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(shot, 0, 0);
    if (overlay && !hidden) ctx.drawImage(overlay, 0, 0, canvas.width, canvas.height);
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${symbol}-chart.png`;
    track("chart_png_export", { symbol });
    link.click();
  }

  async function askAssist(text: string) {
    const questionText = text.trim();
    if (!questionText) return;
    setAsking(true);
    try {
      const response = await fetch("/api/chart-assist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ symbol, question: questionText, bars: visible }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر التحليل");
      const actions: string[] = data.actions ?? [];
      if (actions.length > 0) {
        onIndicators({
          ma20: actions.includes("hide-ma") ? false : indicators.ma20 || actions.includes("ma20"),
          ma50: actions.includes("hide-ma") ? false : indicators.ma50 || actions.includes("ma50"),
          rsi: indicators.rsi || actions.includes("rsi"),
          volume: indicators.volume || actions.includes("volume"),
        });
      }
      setAnswer(data.answer || "");
      setAssistNote(data.notice || "للتعليم فقط، وليست توصية شراء أو بيع.");
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : "تعذر التحليل");
    } finally {
      setAsking(false);
    }
  }

  const body = (
    <div className={`chart-shell ${pro ? "pro" : ""}`}>
      <div className="chart-toolbar">
        <div className="segment">
          {(["D", "W", "M"] as Timeframe[]).map((item) => (
            <button key={item} className={timeframe === item ? "on" : ""} type="button" onClick={() => setTimeframe(item)}>
              {item === "D" ? "يومي" : item === "W" ? "أسبوعي" : "شهري"}
            </button>
          ))}
        </div>
        <div className="segment">
          {RANGES.map((item) => (
            <button key={item} className={range === item ? "on" : ""} type="button" onClick={() => setRange(item)}>
              {item === "All" ? "الكل" : item}
            </button>
          ))}
        </div>
        <button className="quiet" type="button" onClick={() => { if (!pro) track("chart_pro_opened", { symbol }); onPro(!pro); }}>
          {pro ? "إغلاق التكبير" : "تكبير"}
        </button>
      </div>
      <p className="hint">
        {style === "candle"
          ? "الشموع داخل اليوم غير معروضة لأن المصدر المجاني لا ينشرها لأسهم البورصة. البيانات مؤجلة."
          : "المعروض سعر يومي منشور، بلا شموع داخل اليوم. البيانات مؤجلة."}
      </p>
      <div className="chart-legend">{legend || "حرّك المؤشر لقراءة السعر"}</div>
      {pro && (
        <div className="draw-toolbar">
          {(
            [
              ["cursor", "مؤشر"],
              ["trend", "اتجاه"],
              ["hline", "أفقي"],
              ["ray", "شعاع"],
              ["rect", "مستطيل"],
              ["fib", "فيبوناتشي"],
              ["text", "نص"],
              ["ruler", "مسطرة"],
            ] as Array<[Tool, string]>
          ).map(([id, label]) => (
            <button key={id} className={tool === id ? "on" : ""} type="button" disabled={locked && id !== "cursor"} onClick={() => setTool(id)}>
              {label}
            </button>
          ))}
          <button className={magnet ? "on" : ""} type="button" onClick={() => setMagnet((value) => !value)}>
            مغناطيس
          </button>
          <button className={locked ? "on" : ""} type="button" onClick={() => setLocked((value) => !value)}>
            قفل
          </button>
          <button className={hidden ? "on" : ""} type="button" onClick={() => setHidden((value) => !value)}>
            إخفاء الرسوم
          </button>
          <button type="button" onClick={() => setDrawings([])}>
            مسح
          </button>
          <button type="button" onClick={() => void exportPng()}>
            حفظ صورة
          </button>
          <button type="button" onClick={() => setAssistOpen((value) => !value)}>
            مساعد الرسم
          </button>
        </div>
      )}
      <div className="indicator-row">
        <label>
          <input type="checkbox" checked={indicators.ma20} onChange={(event) => onIndicators({ ...indicators, ma20: event.target.checked })} />
          متوسط 20
        </label>
        <label>
          <input type="checkbox" checked={indicators.ma50} onChange={(event) => onIndicators({ ...indicators, ma50: event.target.checked })} />
          متوسط 50
        </label>
        <label>
          <input type="checkbox" checked={indicators.rsi} onChange={(event) => onIndicators({ ...indicators, rsi: event.target.checked })} />
          RSI 14
        </label>
        {bars.some((bar) => bar.volume != null) && (
          <label>
            <input type="checkbox" checked={indicators.volume} onChange={(event) => onIndicators({ ...indicators, volume: event.target.checked })} />
            الحجم
          </label>
        )}
      </div>
      {visible.length === 0 ? (
        <p className="hint">لا توجد سلسلة كافية للرسم.</p>
      ) : (
        <div className="chart-stage">
          <div ref={hostRef} className="lw-chart" />
          <canvas
            ref={overlayRef}
            className={`chart-overlay ${pro && tool !== "cursor" && !locked ? "active" : ""}`}
            onClick={onCanvasClick}
          />
        </div>
      )}
      <p className="hint">
        {note} {fetchedAt ? `آخر حفظ: ${new Date(fetchedAt).toLocaleString("ar-EG", { timeZone: "Africa/Cairo" })}.` : ""} مؤجل / آخر تحديث ظاهر أعلاه.
      </p>
      <p className="hint">
        الرسوم بمكتبة{" "}
        <a href="https://www.tradingview.com/lightweight-charts/" target="_blank" rel="noreferrer">
          TradingView lightweight-charts
        </a>
        .
      </p>
      {pro && assistOpen && (
        <aside className="assist-panel">
          <h2>مساعد الرسم</h2>
          <p className="hint">للتعليم فقط، وليست توصية شراء أو بيع. الأوامر مثل: حلّل الرسم، الدعم والمقاومة، أظهر متوسط 20 ومتوسط 50.</p>
          <div className="assist-actions">
            <button className="ghost" type="button" onClick={() => void askAssist("حلّل الرسم")}>
              حلّل الرسم
            </button>
            <button className="ghost" type="button" onClick={() => void askAssist("الدعم والمقاومة")}>
              الدعم والمقاومة
            </button>
            <button className="ghost" type="button" onClick={() => void askAssist("أظهر متوسط 20 ومتوسط 50")}>
              أظهر المتوسطات
            </button>
          </div>
          <label>
            سؤالك
            <textarea value={question} onChange={(event) => setQuestion(event.target.value)} />
          </label>
          <button className="primary" type="button" disabled={asking} onClick={() => void askAssist(question)}>
            {asking ? "جارٍ القراءة" : "اسأل"}
          </button>
          {answer && <p className="assist-answer">{answer}</p>}
          <p className="hint">{assistNote}</p>
        </aside>
      )}
    </div>
  );

  if (!pro) return body;
  return <div className="pro-layer">{body}</div>;
}
