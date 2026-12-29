import { useEffect, useId, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ArrowLeft, ArrowRight, BookOpenText } from "lucide-react";
import { Reading } from "../Reading";
import { readings } from "@/lib/readings";
import { GLOSSARY } from "@/lib/glossary";
import { parseMoney, moneyStep, maxEgp } from "@/lib/money";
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
  const formatted = fmt(shown);
  return (
    <bdi dir="ltr" style={{ "--figure-size": 100 / formatted.length + "cqw" } as React.CSSProperties}>
      {formatted}
    </bdi>
  );
}

// Keep a malformed draft visible, and never continue using a different number by accident.
export function amountsReady(button: HTMLButtonElement) {
  const invalid = button.closest("main")?.querySelector<HTMLInputElement>('.dial input[aria-invalid="true"]');
  if (invalid) {
    invalid.closest("details")?.setAttribute("open", "");
    invalid.focus();
  }
  return !invalid;
}

export function AmountControl({
  scrub = false,
  label,
  value,
  onChange,
  min = 0,
  max = maxEgp,
  step,
  unit = "ج.م",
  icon,
}: {
  scrub?: boolean;
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  icon?: ReactNode;
}) {
  const [text, setText] = useState<string | null>(null);
  const feedback = useId();
  const currency = unit === "ج.م";
  const increment = step ?? (currency ? 0.01 : 1);
  function parse(v: string) {
    const amount = parseMoney(v.replace(/^-/, ""));
    if (amount == null) return null;
    const n = (amount / 100) * (v.startsWith("-") ? -1 : 1);
    return n >= min && n <= max && (increment < 1 || Number.isInteger(n)) ? n : null;
  }
  const invalid = text !== null && parse(text) === null;
  function edit(v: string) {
    setText(v);
    const n = parse(v);
    if (n !== null) onChange(n);
  }
  function adjust(direction: 1 | -1) {
    const jump = currency ? moneyStep(value, direction) : unit === "٪" && max > 80 ? 5 : increment;
    setText(null);
    onChange(Math.min(max, Math.max(min, Math.round((value + direction * jump) * 100) / 100)));
  }
  const display = text ?? fmt(value);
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
              onClick={() => adjust(1)}
            >
              +
            </button>
          )}
          <span className={"dial-value" + (display.length > 9 ? " wide-number" : "")}>
            <input
              aria-label={label + " بالأرقام"}
              dir="ltr"
              inputMode={min < 0 ? "text" : "decimal"}
              value={display}
              aria-invalid={invalid}
              aria-describedby={invalid ? feedback : undefined}
              disabled={max === min}
              style={{ width: Math.max(2, display.length + 0.55) + "ch" }}
              onFocus={(e) => {
                // Removing grouping separators after selecting resets the caret in Chromium.
                if (!invalid) flushSync(() => setText(String(value)));
                e.currentTarget.select();
              }}
              onBlur={() => {
                if (!invalid) setText(null);
              }}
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
              onClick={() => adjust(-1)}
            >
              −
            </button>
          )}
        </span>
      </div>
      {invalid && (
        <small className="dial-error" id={feedback} role="alert">
          اكتب {increment === 1 ? "عدد صحيح" : "رقم"} من <bdi dir="ltr">{fmt(min)}</bdi> لـ{" "}
          <bdi dir="ltr">{fmt(max)}</bdi> {unit}. الحسبة الحالية على {fmt(value)}.
        </small>
      )}
      {scrub && (
        <input
          type="range"
          aria-label={label}
          aria-valuetext={fmt(value) + " " + unit}
          disabled={max === min}
          min={min}
          max={max}
          step={increment}
          value={value}
          onChange={(e) => {
            setText(null);
            onChange(Number(e.target.value));
          }}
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
      <p>{def.explain.replace(/\[\[\w+:(.*?)\]\]/g, "$1")}</p>
      <p>{def.example}</p>
      {readings[term] ? <Reading term={term} /> : <a href="/tools#glossary">القاموس</a>}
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
  more,
}: {
  lesson: Lesson;
  title?: string;
  children: ReactNode;
  next: string;
  action: () => void;
  extra?: ReactNode;
  more?: ReactNode;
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
        <button
          className="book-action"
          onClick={(e) => {
            if (amountsReady(e.currentTarget)) action();
          }}
        >
          {next}
          <ArrowLeft size={20} />
        </button>
        {extra}
        <a className="book-link" href={"#challenge/" + lesson}>
          جرّب التحدي
        </a>
      </div>
      {more}
    </main>
  );
}
