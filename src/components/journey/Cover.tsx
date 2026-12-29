import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, Coins, Wallet, RotateCcw } from "lucide-react";
import { calendarAmounts, openingExample } from "@/lib/journey";
import { maxDailyEgp } from "@/lib/money";
import { Count, AmountControl, amountsReady, money, fmt } from "./Controls";

export function Calendar({
  days,
  alex,
  switchCity,
  secret,
}: {
  days: number;
  alex: boolean;
  switchCity: () => void;
  secret: () => void;
}) {
  const taps = useRef(0),
    corners = useRef(0);
  // Keep the calendar at 30 cells and label the scale even when the last cell is partial.
  const block =
    [1, 3, 7, 15, 30, 90, 180, 365].find((n) => days <= n * 30) ?? Math.ceil(days / (30 * 365)) * 365;
  const unit =
    block === 1
      ? "يوم"
      : block === 365
        ? "سنة"
        : block > 365
          ? fmt(block / 365) + " سنة"
          : fmt(block) + (block < 11 ? " أيام" : " يوم");
  return (
    <div className="calendar-wrap">
      <div className="calendar">
        <div aria-hidden="true" className="binding">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="landscape">
          <Image
            src={alex ? "/alex.webp" : "/nile.webp"}
            width={1200}
            height={400}
            unoptimized
            priority
            alt={alex ? "بحر إسكندرية" : "النيل في القاهرة"}
          />
          <button
            aria-label="الشمس"
            onClick={() => {
              if (++taps.current % 7 === 0) switchCity();
            }}
          />
        </div>
        <div className="tear" />
        <div className="leaves">
          <div className="days-number" aria-live="polite">
            <Count value={days} /> <span>يوم</span>
          </div>
          <div className="days-grid" aria-hidden="true">
            {Array.from({ length: 30 }, (_, i) => {
              const filled = Math.min(1, Math.max(0, days / block - i));
              return (
                <i key={i}>
                  <span style={{ transform: "scaleX(" + filled + ")" }} />
                </i>
              );
            })}
          </div>
          <div className="calendar-caption">كل مربّع = {unit}</div>
          <button
            className="corner"
            aria-label="طرف الدفتر"
            onClick={() => {
              if (++corners.current % 5 === 0) secret();
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function Cover({
  start,
  initial,
  alex,
  switchCity,
}: {
  initial?: Record<string, number>;
  start: (cash: number, daily: number, personal: boolean) => void;
  alex: boolean;
  switchCity: () => void;
}) {
  const [cash, setCash] = useState(initial?.cash ?? openingExample.cash);
  const [daily, setDaily] = useState(initial?.daily ?? openingExample.daily);
  const { days, spending } = calendarAmounts(cash, daily);
  const changed = cash !== openingExample.cash || daily !== openingExample.daily;
  const [resetKey, reset] = useState(0);
  return (
    <main className="discovery book-width">
      <div className="discovery-heading">
        <div className="first-line">
          <svg width="26" height="25" viewBox="0 0 31 28" aria-hidden="true">
            <path
              d="M5 2l2 11M18 5l-5 10M27 17l-11 4"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="3.5"
            />
          </svg>
          جرّب بنفسك
        </div>
        <h1>
          لو دخلك وقف النهارده،
          <br />
          فلوسك تكفّيك{" "}
          <span>
            كام يوم؟
            <svg viewBox="0 0 198 16" preserveAspectRatio="none" aria-hidden="true">
              <path d="M3 11Q69 -4 190 6Q199 9 194 11Q85 6 8 15Q0 16 3 11" fill="currentColor" />
            </svg>
          </span>
        </h1>
      </div>
      <Calendar days={days} alex={alex} switchCity={switchCity} secret={() => (location.hash = "tile")} />
      <div className="discovery-controls" key={resetKey}>
        <div className="between">
          <p>
            {changed ? (
              <>
                مصروف 30 يوم · <b>{money(spending)}</b>
              </>
            ) : (
              "جرّب تقلّل مصروف اليوم لـ 400 جنيه."
            )}
          </p>
          {changed && (
            <button
              className="reset"
              aria-label="رجّع المثال"
              onClick={() => {
                setCash(openingExample.cash);
                setDaily(openingExample.daily);
                reset(resetKey + 1);
              }}
            >
              <RotateCcw size={18} />
            </button>
          )}
        </div>
        <AmountControl label="معاك" icon={<Wallet />} value={cash} onChange={setCash} />
        <AmountControl
          label="بتصرف في اليوم"
          icon={<Coins />}
          value={daily}
          onChange={setDaily}
          min={0.01}
          max={maxDailyEgp}
        />
        <button
          className="book-action"
          onClick={(e) => {
            if (amountsReady(e.currentTarget)) start(cash, daily, true);
          }}
        >
          احسبها بفلوسي <ArrowLeft />
        </button>
        <button
          className="book-link continue-example"
          onClick={(e) => {
            if (amountsReady(e.currentTarget)) start(cash, daily, false);
          }}
        >
          كمّل بالمثال ده
        </button>
      </div>
    </main>
  );
}
