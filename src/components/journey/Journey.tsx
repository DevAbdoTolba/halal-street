import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Coins, Shield, Sprout, Tent, X } from "lucide-react";
import {
  budget,
  chapters,
  calendarDemo,
  openingExample,
  isLesson,
  order,
  type Journey,
  type Lesson,
  type Plan,
} from "@/lib/journey";
import { cairoDay, type Ledger } from "@/lib/ledger";
import { track } from "@/lib/analytics-client";
import { AmountControl, fmt } from "./Controls";
import { Cover } from "./Cover";
import { SafetyPlan, Split } from "./Plan";
import { Labs } from "./Labs";

import { Guide, needsGuide } from "./Guide";
import { moveScreen } from "@/lib/motion";
import { MapPage, Challenge, suggest } from "./Challenges";
import { report, challengeURL, nextTier, storyNames, type Tier } from "@/lib/challenges";

const symbols = [Shield, Coins, Sprout, Tent];
type Props = { ledger: Ledger; commit: (ledger: Ledger, message?: string) => boolean };
export function NextDiscovery({ ledger, commit }: Props) {
  const j = ledger.journey;
  const id = suggest(ledger);
  const { done, points } = report(ledger.mastery);
  const allDone = points === 3250;
  const why =
    j.active === id
      ? "كمّل من آخر مرة"
      : id === "safety"
        ? "شوف قدّامك كام يوم من غير دخل"
        : id === "shock"
          ? "راجع تأثير مصاريف مفاجئة على خطتك"
          : id === "future"
            ? "جرّب وقت أطول لهدفك"
            : "الاكتشاف الجاي";
  return (
    <>
      <div className="jot next-discovery">
        <div className="between">
          <span>{allDone ? "جرّب تقارن على بيانات تاريخية" : why}</span>
          {order.filter((l) => !done.includes(l)).length > 1 && (
            <button
              className="round"
              aria-label="اقترح حاجة تانية"
              onClick={() => {
                const skipped = [...j.skipped.filter((v) => v !== id), id];
                if (order.every((v) => skipped.includes(v) || done.includes(v)))
                  skipped.splice(0, skipped.length - 1);
                commit({ ...ledger, journey: { ...j, active: null, skipped } });
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
        <a href={allDone ? "/tools#time" : challengeURL(ledger.mastery, id)}>
          {allDone ? "لو كنت استثمرت زمان؟" : storyNames[id]}
          <ArrowLeft />
        </a>
      </div>
      <a className="chapter-strip" href="#journey">
        {chapters.map((c, i) => {
          const Icon = symbols[i];
          return (
            <span key={c.name} className={c.lessons.some((l) => done.includes(l)) ? "started" : ""}>
              <Icon />
              {c.name}
            </span>
          );
        })}
      </a>
    </>
  );
}

export function JourneyPage({ ledger, commit, page }: Props & { page: string }) {
  const j = ledger.journey;
  const latest = ledger.entries[0]?.amount;
  const clicked = useRef(false);
  const [tileRate, setTileRate] = useState(25);
  const [, routeId, rankText] = page.split("/");
  const challenge =
    page === "risk" ? "risk" : page.startsWith("challenge/") && isLesson(routeId) ? routeId : null;
  const [intro, setIntro] = useState(() => (page === "journey" || !!challenge) && needsGuide());
  const [requested] = useState<Tier>(() => {
    if (!challenge) return 0;
    const unlocked = nextTier(ledger.mastery, challenge);
    return /^[012]$/.test(rankText) ? (Math.min(Number(rankText), unlocked) as Tier) : unlocked;
  });
  const tier = challenge ? (Math.min(requested, nextTier(ledger.mastery, challenge)) as Tier) : 0;
  const id: Lesson =
    challenge ??
    (page === "risk-lab"
      ? "risk"
      : page === "try" || page === "safety/from-cover"
        ? "safety"
        : page === "tile"
          ? "inflation"
          : isLesson(page)
            ? page
            : "cover");
  const demo = page === "try";
  const cover = j.scenarios.cover;
  const draft =
    id === "safety" && (demo || page === "safety/from-cover")
      ? calendarDemo(cover?.cash ?? openingExample.cash, cover?.daily ?? openingExample.daily)
      : undefined;
  useEffect(() => {
    if (page === "journey" || page === "badges" || page === "tile" || page === "settings") return;
    track("lesson_open", { lesson: id });
    if (page === "home") return;
    if (j.active !== id) commit({ ...ledger, journey: { ...j, active: id } });
    // Only record entry on a route change. Prop edits within the lesson shouldn't reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
  function finish(to: string, data: Record<string, number>, plan?: Plan) {
    const dest = to.startsWith("challenge/") ? to.split("/")[1] : to.split("/")[0];
    const active = isLesson(dest) ? dest : to === "try" ? "safety" : null;
    const journey: Journey = {
      ...j,
      active: to === "/tools#screener" ? "invest" : active,
      plan: plan ?? j.plan,
      done: [...new Set([...j.done, id])],
      skipped: j.skipped.filter((key) => key !== id),
      scenarios: { ...j.scenarios, [id]: data },
    };
    const entries =
      plan && id === "safety" && latest === undefined
        ? [{ id: "opening-" + Date.now(), day: cairoDay(), note: "", amount: plan.cash }]
        : ledger.entries;
    if (!commit({ ...ledger, journey, entries }, plan ? "حفظنا خطتك في الدفتر" : "")) return;
    if (to.startsWith("/")) location.assign(to);
    else location.hash = to;
  }
  function interact() {
    if (!clicked.current) {
      clicked.current = true;
      track("lesson_interact", { lesson: id });
    }
  }
  if (intro)
    return (
      <Guide
        lesson={challenge ?? suggest(ledger)}
        direct={!!challenge}
        close={() => moveScreen(() => setIntro(false))}
      />
    );
  if (page === "journey" || page === "badges")
    return (
      <MapPage
        openGuide={() => moveScreen(() => setIntro(true))}
        ledger={ledger}
        badges={page === "badges"}
      />
    );
  if (challenge) return <Challenge id={challenge} t={tier} ledger={ledger} commit={commit} />;
  if (page === "tile")
    return (
      <main className="experiment book-width">
        <h1>تحت البلاطة</h1>
        <p>لقيت الاسم اللي كان ممكن نسمّي بيه الدفتر! لو خبّيت ألف جنيه هنا، هتشتري بيهم إيه بعد سنة؟</p>
        <div className="jot">
          بعد الغلا، هيشتروا قدّ <strong>{fmt(1000 / (1 + tileRate / 100))} جنيه</strong> من فلوس النهارده.
        </div>
        <AmountControl label="زيادة الأسعار" unit="٪" value={tileRate} onChange={setTileRate} max={80} />
        <a className="book-link crumb" href="#inflation">
          جرّب تغيّر التضخم <ArrowLeft />
        </a>
      </main>
    );
  return (
    <div
      onChangeCapture={interact}
      onClickCapture={(e) => {
        if ((e.target as Element).closest(".journey-choices,summary")) interact();
      }}
    >
      {id === "cover" ? (
        <Cover
          initial={cover}
          alex={j.alex}
          switchCity={() => commit({ ...ledger, journey: { ...j, alex: !j.alex } })}
          start={(cash, daily, personal) => {
            const edited = cash !== openingExample.cash || daily !== openingExample.daily;
            const review = edited && !j.plan && latest === undefined;
            finish(!personal ? "try" : review ? "safety/from-cover" : "safety", { cash, daily });
          }}
        />
      ) : id === "safety" ? (
        <SafetyPlan
          latest={latest}
          plan={j.plan}
          demo={demo ? draft : undefined}
          initial={!demo && !j.plan && latest === undefined ? draft : undefined}
          save={(p) =>
            finish(
              budget(p).net <= 0 ? "challenge/shock" : "challenge/inflation",
              demo ? { ...p } : {},
              demo ? undefined : p,
            )
          }
        />
      ) : id === "split" ? (
        <Split
          plan={j.plan}
          balance={latest}
          finish={(p) => finish("home", { ...p }, j.plan ? p : undefined)}
        />
      ) : (
        <Labs id={id} ledger={ledger} finish={finish} />
      )}
    </div>
  );
}
