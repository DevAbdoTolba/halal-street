import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, Coins, Wallet, RotateCcw } from "lucide-react";
import { Count, AmountControl, fmt } from "./Controls";

export function Calendar({
  days,
  alex,
  switchCity,
  secret,
  difference,
}: {
  days: number;
  alex: boolean;
  switchCity: () => void;
  secret: () => void;
  difference?: number;
}) {
  const taps = useRef(0),
    corners = useRef(0);
  const page = Math.max(0, Math.ceil(days / 30) - 1);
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
            {Array.from({ length: 30 }, (_, i) => (
              <i key={i} className={page * 30 + i < days ? "covered" : ""} />
            ))}
          </div>
          <div className="calendar-caption">
            {difference ? (
              <>
                كده فلوسك تكفّيك {fmt(Math.abs(difference))} يوم {difference > 0 ? "زيادة" : "أقل"}
              </>
            ) : page ? (
              <>عدّيت {fmt(page * 30)} يوم، ودي آخر صفحة</>
            ) : (
              "كل مربّع بيمثّل يوم"
            )}
          </div>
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
  alex,
  switchCity,
}: {
  start: (cash: number, daily: number, personal: boolean) => void;
  alex: boolean;
  switchCity: () => void;
}) {
  const [cash, setCash] = useState(3000);
  const [daily, setDaily] = useState(150);
  const days = Math.floor(cash / daily);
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
      <Calendar
        days={days}
        difference={days - 20}
        alex={alex}
        switchCity={switchCity}
        secret={() => (location.hash = "tile")}
      />
      <div className="discovery-controls">
        <div className="between">
          <p>جرّب تقلّل مصروف اليوم لـ 120 جنيه.</p>
          {(cash !== 3000 || daily !== 150) && (
            <button
              className="reset"
              aria-label="رجّع المثال"
              onClick={() => {
                setCash(3000);
                setDaily(150);
              }}
            >
              <RotateCcw size={18} />
            </button>
          )}
        </div>
        <AmountControl label="معاك" icon={<Wallet />} value={cash} onChange={setCash} max={10000} />
        <AmountControl
          label="بتصرف في اليوم"
          icon={<Coins />}
          value={daily}
          onChange={setDaily}
          min={1}
          max={400}
        />
        <button className="book-action" onClick={() => start(cash, daily, true)}>
          احسبها بفلوسي <ArrowLeft />
        </button>
        <button className="book-link continue-example" onClick={() => start(cash, daily, false)}>
          كمّل بالمثال ده
        </button>
      </div>
    </main>
  );
}
