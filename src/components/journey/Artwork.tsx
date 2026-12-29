import {
  Banknote,
  Check,
  Coins,
  Factory,
  Gem,
  HardHat,
  Medal,
  Receipt,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
  Store,
  Ticket,
  Wallet,
} from "lucide-react";
import { chapters, type Lesson } from "@/lib/journey";

export const emblems = {
  cover: Wallet,
  safety: ShieldCheck,
  shock: HardHat,
  inflation: ShoppingBasket,
  gold: Gem,
  shop: Store,
  profits: Coins,
  price: Banknote,
  screen: Check,
  invest: Ticket,
  future: Sprout,
  risk: Factory,
  split: Receipt,
};
export const chapterIndex = (id: Lesson) => chapters.findIndex((c) => c.lessons.some((l) => id === l));

export function Badge({ id, rank = 0 }: { id: Lesson; rank?: number }) {
  const Icon = emblems[id] ?? Medal;
  return (
    <span aria-hidden="true" className={"skill-seal metal-" + rank}>
      <Icon size={23} strokeWidth={2.2} />
    </span>
  );
}

// An Egyptian street, with a different shopfront for each story.
export function Street({ id }: { id: Lesson }) {
  const shop = ["shop", "profits", "price", "inflation", "gold", "split"].includes(id);
  const factory = ["risk", "invest", "screen"].includes(id);
  const shutters = id === "future" || id === "risk";
  return (
    <svg
      className={"story-scene tone-" + chapterIndex(id)}
      viewBox="0 0 380 116"
      fill="none"
      aria-hidden="true"
    >
      <rect width="380" height="116" fill="var(--sky)" />
      <circle cx="285" cy="44" r="30" fill="#ffbd45" />
      <path
        d="M0 79h23V51h32v14h11V33h19v7h12v37h16V61h30v32h121V63h35V51h17v11h18V41h19v22h27v53H0Z"
        fill="#457b71"
        opacity=".25"
      />
      <path d="M0 107Q40 73 90 92T185 91T310 85T380 96V116H0Z" fill="#559777" />
      <path d="M0 106H380V116H0Z" fill="#efce94" />
      <g stroke="#163f36" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
        <path d="M61 18q6 0 9 4 3-6 10-6m9 11q4-1 8 3 2-5 7-5m139-12q5 0 7 3 4-5 8-4" strokeWidth="1.5" />
        <g transform="translate(313 37)">
          <path d="M2 68Q7 43 0 1l-5 1q5 44-2 66Z" fill="#c2854c" />
          <path
            d="M0 0Q-16-23-36-5q17-5 31 7-28-9-33 20Q-22 6-5 5q-19 9-10 31Q-10 14 0 5q18 5 24 22Q25 7 5 3q19-6 31 6Q30-9 6-2q12-11 26-12Q10-21 0 0Z"
            fill="#287556"
          />
          <circle r="4" fill="#f4994e" />
          <circle cx="6" cy="5" r="3" fill="#f4994e" />
        </g>
        <path d="M120 105V37h137v68Z" fill="#fff1c9" />
        {factory ? (
          <g>
            <path d="M132 54V13h16v38m75 7V19h14v42" fill="#e38759" />
            <path d="M119 59l45-26v26l46-26v26l48-26v72H119Z" fill="#a8c7c5" />
            {[130, 175, 220].map((x) => (
              <path key={x} d={`M${x} 65h25v15h-25zm12 0v15`} fill="#fff8d7" />
            ))}
            <path d="M165 105V86h46v19" fill={shutters ? "#d5855d" : "#326657"} />
          </g>
        ) : (
          <g>
            <rect x="117" y="25" width="143" height="23" rx="4" fill="#fff7d8" />
            <text
              x="188"
              y="41"
              textAnchor="middle"
              fill="#153d34"
              fontSize="12"
              fontWeight="900"
              stroke="none"
            >
              {id === "future"
                ? "ورشة العيلة"
                : id === "gold"
                  ? "الصاغة"
                  : id === "inflation"
                    ? "بقالة الحارة"
                    : shop
                      ? "عصير عم حسن"
                      : id === "shock"
                        ? "ميكانيكي"
                        : "بيت العيلة"}
            </text>
            <rect x="130" y="60" width="115" height="45" fill={shutters ? "#bcada0" : "#235847"} />
            {shutters ? (
              <>
                {[68, 76, 84, 92, 100].map((y) => (
                  <path key={y} d={`M130 ${y}h115`} strokeWidth="1" />
                ))}
                <g transform="rotate(-9 187 80)">
                  <rect x="164" y="68" width="46" height="21" fill="#fff9e7" />
                  <text
                    x="187"
                    y="83"
                    textAnchor="middle"
                    fontWeight="900"
                    fontSize="12"
                    fill="#bc4625"
                    stroke="none"
                  >
                    اتباعت
                  </text>
                </g>
              </>
            ) : (
              <>
                <rect x="139" y="67" width="32" height="38" fill="#eaa45b" />
                <rect x="181" y="68" width="55" height="26" fill="#acd9d5" />
                <path d="M208 68v26m-27-14h55" />
                {shop &&
                  Array.from({ length: 7 }, (_, i) => (
                    <circle
                      key={i}
                      cx={184 + 8 * i}
                      cy={89 - (i % 2) * 3}
                      r="5"
                      fill={i % 2 ? "#f28a43" : "#ffc950"}
                      strokeWidth="1.2"
                    />
                  ))}
                <path d="M176 96h64v9h-64Z" fill="#fbe1a2" />
              </>
            )}
            {Array.from({ length: 10 }, (_, i) => (
              <path
                key={i}
                d={`M${118 + i * 14} 48h14l${(i - 4) * 1.5} 11q-7 10-15.5 0Z`}
                fill={i % 2 ? "#fff7d7" : shop ? "#e88354" : "#5bb597"}
                strokeWidth="1.45"
              />
            ))}
          </g>
        )}
        <g transform="translate(32 66)">
          <circle cx="13" cy="31" r="9" fill="#fff0c6" />
          <circle cx="49" cy="31" r="9" fill="#fff0c6" />
          <path d="M13 31h21L46 8h-8m8 0 4 23" strokeWidth="3" />
          <path d="M3 25q2-18 22-13l8 16h-8Q17 18 3 25Z" fill="#eb7d4a" />
          <path d="M9 11h17v4H9Z" fill="#1c5947" />
          <path d="M45 8l7-3v7Z" fill="#fff" />
        </g>
        <path d="M20 106h337M90 110h40m110 1h32" />
      </g>
    </svg>
  );
}
