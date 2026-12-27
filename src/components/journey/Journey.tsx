import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronLeft, Coins, Shield, Sprout, Tent, X } from "lucide-react";
import {
  budget,
  chapters,
  example,
  isLesson,
  order,
  recommend,
  titles,
  type Journey,
  type Lesson,
  type Plan,
} from "@/lib/journey";
import { cairoDay, type Ledger } from "@/lib/ledger";
import { track } from "@/lib/analytics-client";
import { Slider, fmt } from "./Controls";
import { Cover } from "./Cover";
import { SafetyPlan, Split } from "./Plan";
import { Labs } from "./Labs";

const symbols = [Shield, Coins, Sprout, Tent];
type Props = { ledger: Ledger; commit: (ledger: Ledger, message?: string) => boolean };

export function MapPage({ ledger }: Pick<Props, "ledger">) {
  const j = ledger.journey;
  return (
    <main className="experiment book-width">
      <h1>رحلتي</h1>
      <p>اختار اللي نفسك تفهمه. كل تجربة تقدر تعيدها بأرقام مختلفة.</p>
      {chapters.every((c) => c.lessons.some((l) => j.done.includes(l))) && (
        <div className="ink-stamp">يا مدير يا مالي</div>
      )}
      <div className="road">
        {chapters.map((c, i) => {
          const Icon = symbols[i];
          return (
            <section key={c.name}>
              <h2>
                <Icon />
                {c.name}
              </h2>
              {c.lessons.map((id) => (
                <a href={"#" + id} key={id}>
                  {j.done.includes(id) ? <Check aria-label="مكتمل" /> : <ChevronLeft />}
                  {titles[id]}
                  {id === j.active && <small>كمّل من هنا</small>}
                </a>
              ))}
            </section>
          );
        })}
      </div>
      <div className="lesson-actions">
        <a className="book-link" href="/tools#library">
          المكتبة وملاحظاتي
        </a>
        <a className="book-link" href="/tools#time">
          لو كنت استثمرت زمان؟
        </a>
        <a className="book-link" href="/tools#zakat">
          زكاة المال
        </a>
        <a className="book-link" href="/tools#all">
          كل الأدوات
        </a>
      </div>
    </main>
  );
}

export function NextDiscovery({ ledger, commit }: Props) {
  const j = ledger.journey;
  const balance = ledger.entries[0]?.amount;
  const id = recommend(j, balance, !!ledger.goal);
  const allDone = order.every((l) => j.done.includes(l));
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
          {order.filter((l) => !j.done.includes(l)).length > 1 && (
            <button
              className="round"
              aria-label="اقترح حاجة تانية"
              onClick={() => {
                const skipped = [...j.skipped.filter((v) => v !== id), id];
                if (order.every((v) => skipped.includes(v) || j.done.includes(v)))
                  skipped.splice(0, skipped.length - 1);
                commit({ ...ledger, journey: { ...j, active: null, skipped } });
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
        <a href={allDone ? "/tools#time" : "#" + id}>
          {allDone ? "لو كنت استثمرت زمان؟" : titles[id]}
          <ArrowLeft />
        </a>
      </div>
      <a className="chapter-strip" href="#journey">
        {chapters.map((c, i) => {
          const Icon = symbols[i];
          return (
            <span key={c.name} className={c.lessons.some((l) => j.done.includes(l)) ? "started" : ""}>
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
  const id: Lesson =
    page === "try" ? "safety" : page === "tile" ? "inflation" : isLesson(page) ? page : "cover";
  const demo = page === "try";
  const cover = j.scenarios.cover;
  useEffect(() => {
    if (page === "journey" || page === "tile" || page === "settings") return;
    track("lesson_open", { lesson: id });
    if (page === "home") return;
    if (!j.done.includes(id) && j.active !== id) commit({ ...ledger, journey: { ...j, active: id } });
    // Only record entry on a route change. Prop edits within the lesson shouldn't reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
  function finish(to: string, data: Record<string, number>, plan?: Plan) {
    const active = isLesson(to) ? to : to === "try" ? "safety" : null;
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
    track("lesson_complete", { lesson: id });
    if (to.startsWith("/")) location.assign(to);
    else location.hash = to;
  }
  function interact() {
    if (!clicked.current) {
      clicked.current = true;
      track("lesson_interact", { lesson: id });
    }
  }
  if (page === "journey") return <MapPage ledger={ledger} />;
  if (page === "tile")
    return (
      <main className="experiment book-width">
        <h1>تحت البلاطة</h1>
        <p>لقيت الاسم اللي كان ممكن نسمّي بيه الدفتر! لو خبّيت ألف جنيه هنا، هتشتري بيهم إيه بعد سنة؟</p>
        <div className="jot">
          بعد الغلا، هيشتروا قدّ <strong>{fmt(1000 / (1 + tileRate / 100))} جنيه</strong> من فلوس النهارده.
        </div>
        <Slider label="زيادة الأسعار" unit="٪" value={tileRate} onChange={setTileRate} max={80} />
        <a className="book-link crumb" href="#inflation">
          حرّك التضخم بنفسك <ArrowLeft />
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
          alex={j.alex}
          switchCity={() => commit({ ...ledger, journey: { ...j, alex: !j.alex } })}
          start={(cash, daily, personal) => finish(personal ? "safety" : "try", { cash, daily })}
        />
      ) : id === "safety" ? (
        <SafetyPlan
          latest={latest}
          plan={j.plan}
          demo={
            demo
              ? { ...example, cash: (cover?.cash ?? 3000) * 100, spending: (cover?.daily ?? 150) * 3000 }
              : undefined
          }
          save={(p) =>
            finish(budget(p).net <= 0 ? "shock" : "inflation", demo ? { ...p } : {}, demo ? undefined : p)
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
