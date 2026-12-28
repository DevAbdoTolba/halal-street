import { moveScreen } from "@/lib/motion";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  Coins,
  Lightbulb,
  Shield,
  Sprout,
  Tent,
  Trophy,
  RotateCcw,
  LockKeyhole,
} from "lucide-react";
import { chapters, order, recommend, titles, type Lesson } from "@/lib/journey";
import {
  challengeURL,
  factory,
  allocations,
  levels,
  nextTier,
  puzzle,
  rank,
  ranks,
  record,
  report,
  runway,
  storyNames,
  thresholds,
  tiers,
  xp,
  type Mastery,
  type Tier,
} from "@/lib/challenges";
import { type Ledger, parseMoney } from "@/lib/ledger";
import { Badge, Street, chapterIndex } from "./Artwork";
import { fmt } from "./Controls";
import { NotebookLink } from "../NotebookHeader";
import { track } from "@/lib/analytics-client";

type Props = { ledger: Ledger; commit: (l: Ledger, message?: string) => boolean };
const symbols = [Shield, Coins, Sprout, Tent];
export function suggest(l: Ledger) {
  const { done } = report(l.mastery);
  if (
    l.journey.active &&
    !l.journey.skipped.includes(l.journey.active) &&
    l.mastery[l.journey.active] &&
    rank(l.mastery, l.journey.active) < 3
  )
    return l.journey.active;
  if (done.length === order.length) return order.find((id) => rank(l.mastery, id) < 3) ?? "cover";
  return recommend({ ...l.journey, done }, l.entries[0]?.amount, !!l.goal);
}
function Level({ m }: { m: Mastery }) {
  const { points, level } = report(m);
  const top = thresholds[level + 1] ?? thresholds[level];
  return (
    <div className="level-sheet">
      <div className="level-flex">
        <div>
          <span>المستوى {level + 1}</span>
          <strong>{levels[level]}</strong>
        </div>
        <div className="medal-lace">
          <Trophy size={34} />
        </div>
      </div>
      <div className="level-flex">
        <progress max={top} value={points} aria-label="نقط الخبرة" />
        <bdi dir="ltr">
          {fmt(points)} / {fmt(top)} XP
        </bdi>
      </div>
    </div>
  );
}

export function MapPage({ ledger, badges = false }: { ledger: Ledger; badges?: boolean }) {
  const m = ledger.mastery;
  const { stamped, points } = report(m);
  const active = suggest(ledger);
  return (
    <main className="quest-page book-width">
      <div className="level-flex">
        <h1>{badges ? "أوسمتي" : "رحلتي"}</h1>
        <a className="book-link" href={badges ? "#journey" : "#badges"}>
          {badges ? (
            <>
              <ArrowRight />
              رحلتي
            </>
          ) : (
            <>
              <Trophy size={18} />
              أوسمتي
            </>
          )}
        </a>
      </div>
      <Level m={m} />
      {stamped && <div className="ink-stamp">يا مدير يا مالي</div>}
      {badges ? (
        <>
          <h2>مجموعة الأختام</h2>
          <p>كل حكاية ليها ٣ رتب. كل رتبة بتديك نقطها مرة واحدة.</p>
          <div className="badge-shelf">
            {order.map((id) => (
              <a key={id} href={challengeURL(m, id)}>
                <Badge id={id} rank={rank(m, id)} />
                <b>{storyNames[id]}</b>
                <small>{ranks[rank(m, id) - 1] ?? "لسه ماخدتوش"}</small>
              </a>
            ))}
          </div>
          <p>
            {points === thresholds[thresholds.length - 1]
              ? "جمعت كل الأختام الدهب!"
              : "الختم الكبير بيتفتح لما تحل تحدّي من كل باب."}
          </p>
        </>
      ) : (
        <>
          {points < thresholds[thresholds.length - 1] && (
            <a className="resume-story" href={challengeURL(m, active)}>
              <Street id={active} />
              <span>
                <small>
                  {m[active] || ledger.journey.active === active ? "كمّل من هنا" : "أول خطوة"} ·{" "}
                  {xp[nextTier(m, active)]} XP
                </small>
                <b>{storyNames[active]}</b>
              </span>
              <ArrowLeft />
            </a>
          )}
          <div className="chapters">
            {chapters.map((c, i) => {
              const Icon = symbols[i];
              const count = c.lessons.filter((id) => rank(m, id)).length;
              return (
                <section key={c.name} className={"tone-" + i}>
                  <div className="level-flex">
                    <h2>
                      <Icon />
                      {c.name}
                    </h2>
                    <bdi>
                      {count} من {c.lessons.length}
                    </bdi>
                  </div>
                  <progress max={c.lessons.length} value={count} aria-label={c.name} />
                  <div className="quest-path">
                    {c.lessons.map((id) => {
                      const r = rank(m, id);
                      const started =
                        ledger.journey.active === id || !!m[id] || ledger.journey.done.includes(id);
                      return (
                        <a
                          href={challengeURL(m, id)}
                          key={id}
                          className={
                            id === active && points < thresholds[thresholds.length - 1] ? "current" : ""
                          }
                        >
                          <span
                            className={"quest-check " + (r ? "checked" : started ? "started" : "")}
                            aria-label={r ? "مكتمل" : started ? "قيد التجربة" : "جديد"}
                          >
                            {r ? <Check /> : null}
                          </span>
                          <span>
                            <b>{storyNames[id]}</b>
                            <small>{titles[id]}</small>
                          </span>
                          {r ? (
                            <span aria-label={ranks[r - 1]}>
                              <Badge id={id} rank={r} />
                            </span>
                          ) : (
                            <em>{started ? "كمّل" : "50 XP"}</em>
                          )}
                          <ChevronLeft size={17} />
                        </a>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
          <div className="lesson-actions">
            <a href="/tools#library">المكتبة</a>
            <a href="/tools#time">جرّب الماضي</a>
            <a href="/tools#zakat">الزكاة</a>
            <a href="/tools#all">كل الأدوات</a>
          </div>
        </>
      )}
    </main>
  );
}

function Timeline({ answer, t }: { answer: number; t: Tier }) {
  const months = runway(answer, t);
  return (
    <div className="months" aria-label={months + " شهر"}>
      {Array.from({ length: 15 }, (_, i) => (
        <i key={i}>
          <span style={{ height: Math.min(100, Math.max(0, ((months - i * 12) * 100) / 12)) + "%" }} />
        </i>
      ))}
    </div>
  );
}

export function Challenge({ ledger, commit, id, t }: { id: Lesson; t: Tier } & Props) {
  const [input, enter] = useState(""),
    [hint, showHint] = useState(false);
  const [result, show] = useState<{ ok: boolean; answer: number; points: number } | null>(null);
  const [allocation, choose] = useState<number | null>(null);

  const m = ledger.mastery;
  const count = rank(m, id);
  const q = puzzle(id, t);
  const answer = parseMoney(input);
  const { level, points } = report(m);
  const next = points === thresholds[thresholds.length - 1] ? null : suggest(ledger);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!result) return;
    const node = feedback.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!result.ok && node.getBoundingClientRect().bottom > window.innerHeight - 88)
      node.scrollIntoView({ block: "nearest", behavior: reduced ? "instant" : "smooth" });
  }, [result]);
  const lab = id === "risk" ? "risk-lab" : id;
  const tierName = ranks[t];
  const passed = result?.ok;
  function submit() {
    if (answer === null || passed) return;
    const n = answer / 100;
    const attempt = record(m, id, t, n);
    const active = attempt.correct ? null : id;
    if (
      !commit({
        ...ledger,
        mastery: attempt.mastery,
        journey: { ...ledger.journey, active, skipped: ledger.journey.skipped.filter((v) => v !== id) },
      })
    )
      return;
    const reveal = () => show({ ok: attempt.correct, answer: n, points: attempt.awarded });
    if (attempt.correct) moveScreen(reveal);
    else reveal();
    track("challenge_attempt", {
      lesson: id,
      tier: t,
      correct: attempt.correct,
      retry: !!m[id]?.attempts[t],
    });
    if (attempt.awarded) track("lesson_complete", { lesson: id, tier: t });
  }
  function edit(v: string) {
    enter(v);
    show(null);
  }
  return (
    <main className={"quest-page play book-width tone-" + chapterIndex(id)}>
      <div className="level-flex">
        <a href="#journey" className="book-link">
          <ArrowRight size={18} />
          رحلتي
        </a>
        <div className="rank-tabs">
          {tiers.map((i) =>
            i > count ? (
              <span key={i}>
                <LockKeyhole size={13} />
                {ranks[i]}
              </span>
            ) : (
              <a key={i} aria-current={t === i ? "step" : undefined} href={challengeURL(m, id, i)}>
                {i < count && <Check size={14} />}
                {ranks[i]}
              </a>
            ),
          )}
        </div>
      </div>
      <div className="level-flex">
        <h1>{storyNames[id]}</h1>
        <span className="xp-prize">{passed ? "اتحلّت" : t < count ? "إعادة" : xp[t] + " XP"}</span>
      </div>
      {!passed && <Street id={id} />}
      {passed ? (
        <div className="won" ref={feedback} tabIndex={-1} role="status">
          <Badge id={id} rank={t + 1} />
          <h2>{result.points ? "خدت الختم ال" + tierName : "حلّيتها صح!"}</h2>
          {result.points > 0 && (
            <bdi className="xp-prize" dir="ltr">
              +{result.points} XP
            </bdi>
          )}
          {id === "future" && <Timeline answer={result.answer} t={t} />}
          <p>{q.why}</p>
          {points - result.points < thresholds[level] && <b>طلعت للمستوى {level + 1}!</b>}
          <Level m={m} />
          {id === "invest" ? (
            <NotebookLink className="book-action" href="/tools#screener">
              جرّب في السوق الافتراضي
              <ArrowLeft size={18} />
            </NotebookLink>
          ) : next ? (
            <a className="book-action" href={challengeURL(m, next)}>
              {storyNames[next]}
              <ArrowLeft size={18} />
            </a>
          ) : (
            <a className="book-action" href="#badges">
              شوف أوسمتك
            </a>
          )}
          {id === "invest" && next && (
            <a className="book-link" href={challengeURL(m, next)}>
              كمّل رحلتك
            </a>
          )}
          {t < 2 && next !== id && (
            <a className="book-link" href={challengeURL(m, id, (t + 1) as Tier)}>
              جرّب المستوى ال{ranks[t + 1]}
            </a>
          )}
          <button
            className="book-link"
            onClick={() => {
              edit("");
              choose(null);
              showHint(false);
            }}
          >
            <RotateCcw size={16} />
            جرّب تاني
          </button>
        </div>
      ) : (
        <>
          {id === "risk" && allocation === null ? (
            <>
              <h2>معاك 10,000 جنيه. هتقسّمهم إزاي؟</h2>
              <div className="factory-choices">
                {allocations.map((a, i) => (
                  <button key={a} onClick={() => choose(i)}>
                    <b>{a}</b>
                    <span className={"allocation option-" + i} />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="story-copy">
                {id === "shop" && t === 0 ? "السهم حتّة من الشركة. " : ""}
                {q.story}
              </p>
              {id === "risk" && allocation !== null && (
                <div className="event-loss">
                  <span>
                    {allocations[allocation]}
                    <strong>{fmt(factory(t, allocation).remaining)} ج.م</strong>
                  </span>
                  <progress
                    aria-label="الباقي بعد الهبوط"
                    value={factory(t, allocation).remaining}
                    max={10000}
                  />
                  <button
                    className="book-link"
                    onClick={() => {
                      choose(null);
                      edit("");
                    }}
                  >
                    جرّب تقسيمة تانية
                  </button>
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                <h2>{q.ask}</h2>
                {(q.labels || t < 2) && (
                  <div className={"choice-board" + (q.labels ? " text-answers" : "")}>
                    {q.choices.map((n, i) => (
                      <button
                        type="button"
                        aria-pressed={answer === n * 100}
                        key={n}
                        onClick={() => edit(String(n))}
                      >
                        {q.labels?.[i] ?? fmt(n)}
                      </button>
                    ))}
                  </div>
                )}
                {!q.labels && (
                  <label className="answer-input">
                    <input
                      placeholder={t === 2 ? "اكتب إجابتك" : "أو اكتب رقم تاني"}
                      aria-label="إجابتك"
                      inputMode="decimal"
                      value={input}
                      onChange={(e) => edit(e.target.value)}
                    />
                    {q.unit}
                  </label>
                )}
                {input.trim() && answer === null && (
                  <p className="book-error" role="alert">
                    اكتب رقم صحيح أو اختار إجابة.
                  </p>
                )}
                <button className="book-action" disabled={answer === null} type="submit">
                  {id === "future" ? "جرّب خطتك" : "اختبر إجابتك"}
                  <ArrowLeft size={19} />
                </button>
              </form>
              {result && !passed && (
                <div className="wrong" ref={feedback} tabIndex={-1} role="status">
                  {id === "future" && <Timeline answer={result.answer} t={t} />}
                  <b>{q.consequence?.(result.answer) ?? "لسه محتاجة محاولة."}</b>
                  <p>{q.hint}</p>
                </div>
              )}
              {!result && (
                <button className="book-link" aria-expanded={hint} onClick={() => showHint(!hint)}>
                  <Lightbulb size={17} />
                  تلميح
                </button>
              )}
              {hint && !result && <p className="wrong">{q.hint}</p>}
            </>
          )}
        </>
      )}
      <a href={"#" + lab} className="book-link sandbox">
        افتح الحاسبة وجرّب بنفسك <ChevronLeft size={17} />
      </a>
    </main>
  );
}
