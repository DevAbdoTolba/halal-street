import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  Factory,
  HeartPulse,
  Landmark,
  RadioTower,
  Search,
  ShoppingBag,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { NotebookLink } from "./NotebookHeader";
import type { Stock } from "@/lib/types";
import type { PaperPayload } from "@/lib/paper";
import type { accountValue, previewOrder } from "@/lib/training";

export const num = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 2 });

const decimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const amountText = (n: number) => (Math.round(n * 100) % 100 === 0 ? num(n) : decimal.format(n));

export function Money({ value, live = false }: { value: number; live?: boolean }) {
  const [display, setDisplay] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    if (!live || matchMedia("(prefers-reduced-motion: reduce)").matches || value === current.current) {
      current.current = value;
      setDisplay(value);
      return;
    }
    const start = current.current;
    const time = performance.now();
    let frame = 0;
    function draw(now: number) {
      const t = Math.max(0, Math.min(1, (now - time) / 190));
      current.current = t === 1 ? value : start + (value - start) * (1 - (1 - t) ** 3);
      setDisplay(current.current);
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [value, live]);
  return (
    <span className="train-money">
      <bdi dir="ltr" aria-label={live ? amountText(value) : undefined}>
        {amountText(live ? display : value)}
      </bdi>{" "}
      <small>ج.م</small>
    </span>
  );
}

export function mark(sector: string): LucideIcon {
  if (sector.includes("بنوك")) return Landmark;
  if (sector.includes("صحية")) return HeartPulse;
  if (sector.includes("تكنولوجيا")) return RadioTower;
  if (sector.includes("أغذية")) return Wheat;
  if (sector.includes("تجارة")) return ShoppingBag;
  return Factory;
}

export function CompanyLine({
  stock,
  href,
  selected = false,
}: {
  stock: Stock;
  href: string;
  selected?: boolean;
}) {
  const Icon = mark(stock.sector_ar);
  return (
    <a href={href} className={selected ? "train-company selected" : "train-company"}>
      <span className="train-icon">
        <Icon size={25} strokeWidth={1.7} />
      </span>
      <span>
        <b>{stock.name_ar}</b>
        <small>{stock.ticker}</small>
      </span>
      <span>
        <Money value={stock.financials.price_egp!} />
        <small>للسهم</small>
      </span>
      {selected ? <ChevronDown size={18} /> : <ChevronLeft size={18} />}
    </a>
  );
}

export function ChooseCompany({ stocks, selling }: { stocks: Stock[]; selling: boolean }) {
  const [query, setQuery] = useState("");
  const matches = stocks
    .filter((s) => (s.name_ar + " " + s.ticker).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name_ar.localeCompare(b.name_ar, "ar"));
  return (
    <>
      <h1>{selling ? "هتبيع من أنهي شركة؟" : "اختار شركة للتجربة"}</h1>
      <label className="train-search">
        <Search size={20} />
        <input
          type="search"
          aria-label="اسم الشركة أو الرمز"
          placeholder="اسم الشركة أو الرمز"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {matches.map((s) => (
        <CompanyLine key={s.ticker} stock={s} href={"#paper/" + s.ticker + (selling ? "/sell" : "")} />
      ))}
      {!matches.length && <p role="status">مفيش سهم متاح بالاسم ده.</p>}
      <NotebookLink href="/#shop" className="book-link">
        يعني إيه سهم؟ <ArrowLeft size={17} />
      </NotebookLink>
    </>
  );
}

type Order = ReturnType<typeof previewOrder>;
export function Exposure({ order, ticker, total }: { order: Order; ticker: string; total: number | null }) {
  const other = total === null ? null : Math.max(0, total - order.after - order.value);
  const weight = Math.min(100, order.weight ?? 0);
  const otherWeight = total && other ? (100 * other) / total : 0;
  return (
    <div className="train-breakdown">
      {order.weight !== null && (
        <div className="train-ring">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="train-cash" cx="60" cy="60" r="53" />
            <circle
              className="train-other"
              cx="60"
              cy="60"
              r="53"
              pathLength="100"
              strokeDasharray={otherWeight + " 100"}
              strokeDashoffset={-weight}
            />
            <circle
              className="train-stock"
              cx="60"
              cy="60"
              r="53"
              pathLength="100"
              strokeDasharray={weight + " 100"}
            />
          </svg>
          <bdi dir="ltr">{num(weight)}%</bdi>
          <span>{ticker}</span>
        </div>
      )}
      <div className="train-key">
        <div>
          <span>
            <i className="train-stock" />
            {num(order.shares)} سهم في {ticker}
          </span>
          <Money value={order.value} />
        </div>
        {other !== null && other >= 0.005 && (
          <div>
            <span>
              <i className="train-other" />
              أسهم تانية
            </span>
            <Money value={other} />
          </div>
        )}
        <div>
          <span>
            <i className="train-cash" />
            كاش متبقي
          </span>
          <Money value={order.after} />
        </div>
      </div>
    </div>
  );
}

export function PriceExperiment({
  value,
  ticker,
  total,
  full = false,
}: {
  value: number;
  ticker: string;
  total: number | null;
  full?: boolean;
}) {
  const [pct, change] = useState(-20);
  const [open, expand] = useState(full);
  const amount = (value * Math.abs(pct)) / 100;
  if (!value) return null;
  return (
    <div className="train-risk">
      <button type="button" aria-expanded={open} onClick={() => expand(!open)}>
        <span>
          {pct === 0
            ? "لو سعر " + ticker + " ثابت"
            : "لو " + ticker + (pct < 0 ? " نزل " : " زاد ") + Math.abs(pct) + "٪"}
        </span>
        <b>
          {pct === 0 ? (
            "مفيش فرق"
          ) : (
            <>
              {pct < 0 ? "هتخسر" : "هتكسب"} <Money value={amount} live />
            </>
          )}
        </b>
        <ChevronDown size={18} />
      </button>
      {open && (
        <div className="train-slide">
          <input
            dir="ltr"
            aria-label="تغيّر سعر السهم بالنسبة المئوية"
            style={{
              backgroundImage:
                "linear-gradient(currentColor,currentColor), linear-gradient(var(--track),var(--track))",
              backgroundSize: Math.abs(pct) + "% 6px,100% 6px",
              backgroundPosition: ((50 + Math.min(pct, 0)) / (100 - Math.abs(pct))) * 100 + "% center,center",
            }}
            type="range"
            min="-50"
            max="50"
            value={pct}
            onChange={(e) => change(+e.target.value)}
          />
          <div dir="ltr" className="train-scale">
            <span>−50%</span>
            <span>0%</span>
            <span>+50%</span>
          </div>
          {total !== null && total > 0 && (
            <p className="train-impact">
              لو باقي الأسعار ثابتة، حسابك كله{" "}
              <b>{pct === 0 ? "ثابت" : (pct < 0 ? "هيقل " : "هيزيد ") + num((amount * 100) / total) + "٪"}</b>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function PracticeAccount({
  paper,
  values,
  stocks,
  reset,
  busy,
}: {
  paper: PaperPayload;
  values: ReturnType<typeof accountValue>;
  stocks: Map<string, Stock>;
  reset: () => void;
  busy: boolean;
}) {
  return (
    <>
      <h1>حسابي التدريبي</h1>
      <div className="train-account">
        <span>
          الكاش <Money value={paper.cash_egp} />
        </span>
        {values ? (
          <>
            <span>
              الأسهم <Money value={values.market} />
            </span>
            <span>
              الإجمالي <Money value={values.total} />
            </span>
            <span>
              ربح أو خسارة الأسهم الحالية <Money value={values.profit} />
            </span>
          </>
        ) : (
          <p>أسعار بعض الأسهم مش متاحة.</p>
        )}
      </div>
      {paper.positions.length > 0 && <h2>أسهمي</h2>}
      {paper.positions.map((p) => {
        const price = stocks.get(p.ticker)?.financials.price_egp;
        return (
          <details className="train-position" key={p.ticker}>
            <summary>
              <b>{p.ticker}</b>
              <span>{num(p.shares)} سهم</span>
              {price ? <Money value={price * p.shares} /> : "السعر غير متاح"}
              <ChevronDown size={18} />
            </summary>
            <div className="train-account">
              <span>
                متوسط الشراء <Money value={p.avg_buy_price} />
              </span>
              {price != null && price > 0 && (
                <>
                  <span>
                    سعر السهم <Money value={price} />
                  </span>
                  <a className="book-link" href={"#paper/" + p.ticker + "/sell"}>
                    بيع تدريبي <ArrowLeft size={17} />
                  </a>
                </>
              )}
            </div>
          </details>
        );
      })}
      <details className="train-history">
        <summary>سجل العمليات ({paper.trades.length})</summary>
        {paper.trades.length === 0 ? (
          <p>لسه مفيش عمليات.</p>
        ) : (
          paper.trades.map((t) => (
            <div key={t.id}>
              <b>
                {t.side === "buy" ? "شراء" : "بيع"} {t.ticker}
              </b>
              <span>
                {num(t.shares)} سهم × <Money value={t.price_egp} />
              </span>
            </div>
          ))
        )}
      </details>
      <a href="#paper" className="book-action">
        تجربة جديدة <ArrowLeft size={20} />
      </a>
      <div className="train-resources">
        <a href="#time">جرّب الأسعار القديمة</a>
        <NotebookLink href="/#invest">قبل أول شراء حقيقي</NotebookLink>
      </div>
      <button
        className="train-reset"
        disabled={busy}
        onClick={() => {
          if (confirm("تمسح كل عمليات التدريب وترجع الرصيد لـ 100,000 جنيه؟")) reset();
        }}
      >
        إعادة ضبط الحساب التدريبي
      </button>
    </>
  );
}
