import { moveScreen } from "@/lib/motion";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  Sparkles,
  Lightbulb,
  Trophy,
  Map as MapIcon,
  RotateCcw,
  LockKeyhole,
} from "lucide-react";
import { chapters, order, recommend, titles, type Lesson } from "@/lib/journey";
import {
  challengeURL,
  pillarMedal,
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
import { limits } from "@/lib/criteria";
import { pillars } from "@/lib/practice";
import { Promotion } from "./Promotion";
import { Practice, Context, Pillar, SoundToggle } from "./Practice";
import { Workshop } from "./Workshop";
import { fmt } from "./Controls";
import { NotebookLink } from "../NotebookHeader";
import { track } from "@/lib/analytics-client";

type Props = { ledger: Ledger; commit: (l: Ledger, message?: string) => boolean };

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
function Level({ m, gained = 0 }: { m: Mastery; gained?: number }) {
  const { points } = report(m);
  const [total, setTotal] = useState(points - gained);
  useEffect(() => {
    if (!gained || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTotal(points);
      return;
    }
    const start = performance.now() + 180;
    let frame = 0;
    function tick(now: number) {
      const fraction = Math.min(1, Math.max(0, (now - start) / 740));
      setTotal(points - Math.round(gained * (1 - fraction) ** 2));
      if (fraction < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [points, gained]);
  const shown = thresholds.filter((n) => n <= total).length - 1;
  const top = thresholds[shown + 1] ?? thresholds[shown];

  return (
    <div className="level-sheet">
      <div className="level-flex">
        <div>
          <span>المستوى {shown + 1}</span>
          <strong>{levels[shown]}</strong>
        </div>
        <div className="medal-lace">
          <Sparkles size={30} />
        </div>
      </div>
      <div className="level-flex">
        <progress max={top} value={total} aria-label="نقط الخبرة" />
        <bdi dir="ltr">
          {fmt(total)} / {fmt(top)} XP
        </bdi>
      </div>
    </div>
  );
}

const medalIcons: Lesson[] = ["safety", "gold", "future", "risk"];
export function MapPage({
  ledger,
  badges = false,
  openGuide,
}: {
  openGuide: () => void;
  ledger: Ledger;
  badges?: boolean;
}) {
  const m = ledger.mastery;
  const { stamped, points } = report(m);
  const active = suggest(ledger);
  return (
    <main className="quest-page book-width">
      <div className="level-flex">
        <h1>{badges ? "أوسمتي" : "رحلتي"}</h1>
        {!badges && (
          <button className="book-link" onClick={openGuide}>
            <MapIcon size={18} />
            خريطة الأركان
          </button>
        )}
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
          <h2>٤ أركان، ٤ أوسمة</h2>
          <p>كمّل الفضي في كل حكايات الركن عشان تاخد وسامه. كمّل الذهبي فيهم كلهم عشان ترقّيه.</p>
          <div className="badge-shelf">
            {chapters.map((c, i) => {
              const medal = pillarMedal(m, c.lessons);
              const goal = medal === 0 ? 2 : 3;
              const complete = c.lessons.filter((id) => rank(m, id) >= goal).length;
              const next = c.lessons.find((id) => rank(m, id) < goal) ?? c.lessons[0];
              return (
                <a key={c.name} href={challengeURL(m, next)}>
                  <Badge id={medalIcons[i]} rank={medal} />
                  <b>{c.name}</b>
                  <small>{medal ? ranks[medal - 1] : "لسه مقفول"}</small>
                  {medal < 3 && (
                    <small>
                      {complete} من {c.lessons.length} لل{ranks[goal - 1]}
                    </small>
                  )}
                </a>
              );
            })}
          </div>
          <p>
            {stamped
              ? "كمّلت الأركان الأربعة بالدهبي."
              : "بتاخد نقاط كل اختبار مرة واحدة. الختم الكبير بعد الأربع أوسمة الدهب."}
          </p>
        </>
      ) : (
        <>
          {points < thresholds[thresholds.length - 1] && (
            <a className="resume-story" href={challengeURL(m, active)}>
              <Street id={active} />
              <span>
                <small>
                  {rank(m, active)
                    ? "المستوى الجاي"
                    : m[active] || ledger.journey.active === active
                      ? "كمّل من هنا"
                      : "أول خطوة"}{" "}
                  · {ranks[nextTier(m, active)]} · {xp[nextTier(m, active)]} XP
                </small>
                <b>{storyNames[active]}</b>
              </span>
              <ArrowLeft />
            </a>
          )}
          <div className="chapters">
            {chapters.map((c, i) => {
              const medal = pillarMedal(m, c.lessons);
              const count = c.lessons.filter((id) => rank(m, id)).length;
              return (
                <section key={c.name} className={"tone-" + i}>
                  <div className="level-flex">
                    <h2>
                      <Pillar index={i} m={m} />
                      {medal > 0 && (
                        <span aria-label={"وسام " + ranks[medal - 1]}>
                          <Badge id={medalIcons[i]} rank={medal} />
                        </span>
                      )}
                    </h2>
                    <bdi>
                      {count} من {c.lessons.length}
                    </bdi>
                  </div>
                  <p className="pillar-purpose">{pillars[i].purpose}</p>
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
                          {r ? <em>{ranks[r - 1]}</em> : <em>{started ? "كمّل" : "50 XP"}</em>}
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
  const [result, show] = useState<{ ok: boolean; answer: number; points: number } | null>(() => {
    const saved = ledger.mastery[id]?.solved[t];
    return saved === undefined ? null : { ok: true, answer: saved, points: 0 };
  });
  const [testing, setTesting] = useState(false);
  const [ready, setReady] = useState(false);
  const [sound, setSound] = useState(() => {
    try {
      return localStorage.getItem("daftar-rewards") !== "off";
    } catch {
      return false;
    }
  });
  const soundRef = useRef<HTMLAudioElement>(null);
  function chime() {
    const player = soundRef.current;
    if (!player) return;
    player.volume = 0.45;
    player.currentTime = 0;
    void player.play().catch(() => {});
  }
  function toggleSound() {
    if (!sound) chime();
    else soundRef.current?.pause();
    setSound(!sound);
    try {
      localStorage.setItem("daftar-rewards", sound ? "off" : "on");
    } catch {
      /* Session only */
    }
  }
  function stage(test: boolean) {
    moveScreen(() => {
      setTesting(test);
      showHint(false);
      show(null);
    }, !test);
  }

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
  const index = chapterIndex(id);
  const chapter = chapters[index];
  const medal = pillarMedal(m, chapter.lessons);
  const earned = result?.points && medal === t + 1;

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
    if (attempt.awarded && sound) chime();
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
      <audio ref={soundRef} src="/reward.mp3" preload="auto" />
      <div className="level-flex chapter-nav">
        <a href="#journey" className="book-link">
          <ArrowRight size={18} />
          رحلتي
        </a>
        <SoundToggle sound={sound} toggle={toggleSound} />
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
      <Context id={id} m={m} />
      <div className="level-flex">
        <h1>{storyNames[id]}</h1>
        <span className="xp-prize">{passed ? "اتحلّت" : t < count ? "إعادة" : xp[t] + " XP"}</span>
      </div>
      {!passed && (
        <>
          <div className="stage-bar">
            <button
              aria-current={!testing ? "step" : undefined}
              disabled={!testing}
              onClick={() => stage(false)}
            >
              ١ · اتعلّم وجرّب
            </button>
            <button
              aria-current={testing ? "step" : undefined}
              disabled={testing || (!ready && count === 0)}
              onClick={() => stage(true)}
            >
              ٢ · اختبر نفسك
            </button>
          </div>
          <div hidden={testing} className="practice">
            <Practice id={id} t={t} ready={ready || count > 0} done={setReady} start={() => stage(true)} />
          </div>
        </>
      )}
      {passed ? (
        <div className="won" ref={feedback} tabIndex={-1} role="status">
          {earned ? <Badge id={medalIcons[index]} rank={medal} /> : null}
          <h2>
            {earned
              ? "وسام " + chapter.name + " ال" + ranks[medal - 1]
              : result.points
                ? "قرار في محلّه!"
                : "حلّيت المستوى ده قبل كده"}
          </h2>
          {result.points > 0 && (
            <div className="xp-burst">
              <bdi className="xp-prize" dir="ltr">
                +{result.points} XP
              </bdi>
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} aria-hidden="true" style={{ transform: "rotate(" + i * 36 + "deg)" }} />
              ))}
            </div>
          )}
          {!result.points && (
            <p>
              {q.story} {q.ask}{" "}
              <b>إجابتك · {q.labels?.[result.answer] ?? fmt(result.answer) + " " + q.unit}</b>
            </p>
          )}
          {id === "future" && <Timeline answer={result.answer} t={t} />}
          <p>{q.why}</p>
          {points - result.points < thresholds[level] && (
            <Promotion level={level} points={points} gain={result.points} />
          )}
          <Level m={m} gained={result.points} />
          {id === "invest" ? (
            <NotebookLink className="book-action" href="/tools#screener">
              جرّب في السوق الافتراضي
              <ArrowLeft size={18} />
            </NotebookLink>
          ) : next ? (
            <a className="book-action" href={challengeURL(m, next)}>
              {storyNames[next]} · {ranks[nextTier(m, next)]}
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
          {t < 2 && t + 1 === count && next !== id && (
            <a className="book-link" href={challengeURL(m, id, (t + 1) as Tier)}>
              جرّب المستوى ال{ranks[t + 1]}
            </a>
          )}
          {!result.points && (
            <button className="book-link" onClick={() => stage(false)}>
              راجع الدرس
            </button>
          )}
          <button
            className="book-link"
            onClick={() => {
              edit("");
              setTesting(true);
              showHint(false);
            }}
          >
            <RotateCcw size={16} />
            جرّب تاني
          </button>
        </div>
      ) : testing ? (
        <>
          <p className="story-copy">
            {id === "risk" ? "معاك 10,000 جنيه. " : ""}
            {q.story}
          </p>
          {id === "screen" && (
            <p className="ratio-reminder">
              {t === 0
                ? "دفتر بينبّهك لو القروض أو الأرصدة أعلى من " +
                  limits.review +
                  "٪، أو دخل الفوايد أعلى من " +
                  limits.reviewIncome +
                  "٪."
                : t === 1
                  ? "التنبيه للقروض فوق " + limits.review + "٪. الفرق بين 10٪ و11٪ نقطة مئوية واحدة."
                  : "حد دخل الفوايد " + limits.income + "٪ من الإيرادات."}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <h2>{q.ask}</h2>
            {q.labels ? (
              <div className="factory-choices">
                {q.labels.map((a, i) => (
                  <button
                    type="button"
                    key={a}
                    aria-pressed={answer === 100 * i}
                    onClick={() => edit(String(i))}
                  >
                    <b>{a}</b>
                    <span className={"allocation option-" + i} />
                  </button>
                ))}
              </div>
            ) : (
              <label className="answer-input">
                <input
                  placeholder="اكتب إجابتك"
                  aria-label="إجابتك"
                  inputMode="decimal"
                  autoComplete="off"
                  value={input}
                  onChange={(e) => edit(e.target.value)}
                />
                {q.unit}
              </label>
            )}
            {input.trim() && answer === null && (
              <p className="book-error" role="alert">
                اكتب رقم من غير حروف، بحد أقصى رقمين بعد العلامة.
              </p>
            )}
            <button className="book-action" disabled={answer === null} type="submit">
              {id === "future" ? "جرّب خطتك" : "اختبر إجابتك"} <ArrowLeft size={19} />
            </button>
          </form>
          {result && (
            <div className="wrong" ref={feedback} tabIndex={-1} role="status">
              {id === "future" && <Timeline answer={result.answer} t={t} />}
              <b>{q.consequence?.(result.answer) ?? "جرّب تاني"}</b>
              <p>{q.hint}</p>
            </div>
          )}
        </>
      ) : null}
      <div className="challenge-tools">
        {!passed && testing && !result && (
          <button className="book-link" aria-expanded={hint} onClick={() => showHint(!hint)}>
            <Lightbulb size={17} />
            تلميح
          </button>
        )}
        <Workshop id={id} use={!passed && testing && !q.labels ? edit : undefined} />
      </div>
      {hint && !result && testing && <p className="wrong">{q.hint}</p>}
    </main>
  );
}
