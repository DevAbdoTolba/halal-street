import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BookOpenText } from "lucide-react";
import { GLOSSARY } from "@/lib/glossary";
import { parseMoney } from "@/lib/ledger";
import { chapters, titles, type Lesson } from "@/lib/journey";

export const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const money = (piastres: number) => fmt(piastres / 100) + " ج.م";

export function Count({ value }: { value: number }) {
  const [shown, set] = useState(value);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const fraction = Math.min(1, Math.max(0, (t - start) / 200));
      set(Math.round(shown + (value - shown) * fraction * (2 - fraction)));
      if (fraction < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Begin at the displayed number whenever a new target arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <bdi dir="ltr">{fmt(shown)}</bdi>;
}

export function AmountControl({
  scrub = false,
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  unit = "ج.م",
  icon,
}: {
  scrub?: boolean;
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max: number;
  step?: number;
  unit?: string;
  icon?: ReactNode;
}) {
  const [text, setText] = useState<string | null>(null);
  function edit(v: string) {
    setText(v);
    const amount = parseMoney(v.replace(/^-/, ""));
    if (amount == null) return;
    const n = (amount / 100) * (v.startsWith("-") ? -1 : 1);
    if (n >= min && n <= max && (step < 1 || Number.isInteger(n))) onChange(n);
  }
  const jump =
    step < 1 && max <= 10
      ? step
      : max >= 50000
        ? 500
        : max >= 5000
          ? 100
          : max >= 400
            ? 10
            : max > 80 && unit === "٪"
              ? 5
              : 1;
  const adjust = (delta: number) =>
    onChange(Math.min(max, Math.max(min, Math.round((value + delta) * 100) / 100)));
  return (
    <div className={scrub ? "dial" : "dial step-dial"}>
      <div className="between">
        <span>
          {icon}
          {label}
        </span>
        <span className="dial-controls">
          {!scrub && (
            <button
              type="button"
              aria-label={"زوّد " + label}
              disabled={value >= max}
              onClick={() => adjust(jump)}
            >
              +
            </button>
          )}
          <span className="dial-value">
            <input
              aria-label={label + " بالأرقام"}
              dir="ltr"
              inputMode={min < 0 ? "text" : "decimal"}
              value={text ?? fmt(value)}
              disabled={max === min}
              style={{ width: Math.max(2, (text ?? fmt(value)).length + 0.55) + "ch" }}
              onFocus={(e) => {
                setText(String(value));
                e.target.select();
              }}
              onBlur={() => setText(null)}
              onChange={(e) => edit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
            {unit}
          </span>
          {!scrub && (
            <button
              type="button"
              aria-label={"قلّل " + label}
              disabled={value <= min}
              onClick={() => adjust(-jump)}
            >
              −
            </button>
          )}
        </span>
      </div>
      {scrub && (
        <input
          type="range"
          aria-label={label}
          aria-valuetext={fmt(value) + " " + unit}
          disabled={max === min}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ backgroundSize: ((value - min) / (max - min || 1)) * 100 + "% 7px,100% 7px" }}
        />
      )}
    </div>
  );
}

export function Choices({
  options,
  selected,
  change,
  label,
}: {
  options: [number, string][];
  selected: number;
  change: (n: number) => void;
  label: string;
}) {
  return (
    <div className="journey-choices" role="group" aria-label={label}>
      {options.map(([id, name]) => (
        <button key={id} aria-pressed={id === selected} onClick={() => change(id)}>
          {name}
        </button>
      ))}
    </div>
  );
}

export function Definition({ term }: { term: string }) {
  const def = GLOSSARY.find((item) => item.id === term);
  if (!def) return null;
  return (
    <details className="definition">
      <summary>
        <BookOpenText size={17} />
        يعني إيه {def.ar}؟
      </summary>
      <bdi>{def.en}</bdi> · {def.explain.replace(/\[\[\w+:(.*?)\]\]/g, "$1")}{" "}
      <a href="/tools#glossary">القاموس</a>
    </details>
  );
}

export function Frame({
  lesson,
  title,
  children,
  next,
  action,
  extra,
}: {
  lesson: Lesson;
  title?: string;
  children: ReactNode;
  next: string;
  action: () => void;
  extra?: ReactNode;
}) {
  const chapter = chapters.find((c) => c.lessons.some((id) => id === lesson))!;
  return (
    <main className="experiment book-width">
      <a className="book-link crumb" href="#journey">
        <ArrowRight />
        رحلتي <span>/</span> {chapter.name}
      </a>
      <h1>{title ?? titles[lesson]}</h1>
      {children}
      <div className="lesson-actions">
        <button className="book-action" onClick={action}>
          {next}
          <ArrowLeft size={20} />
        </button>
        {extra}
        <a className="book-link" href={"#challenge/" + lesson}>
          جرّب التحدي
        </a>
      </div>
    </main>
  );
}
