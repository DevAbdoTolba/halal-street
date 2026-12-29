import { useState } from "react";
import {
  ShoppingBag,
  Ticket,
  ArrowLeft,
  BookOpenText,
  Check,
  ChevronLeft,
  ExternalLink,
  Volume2,
  VolumeX,
} from "lucide-react";
import { chapters, type Lesson } from "@/lib/journey";
import { activity, briefing, cases, pillars, screenCase, splitDecision } from "@/lib/practice";
import { limits } from "@/lib/criteria";
import { challengeURL, rank, runway, type Mastery, type Tier } from "@/lib/challenges";
import { Sheet } from "../NotebookForms";
import { fmt } from "./Controls";
import { Street, chapterIndex } from "./Artwork";
import { Watch } from "./Guide";
import { NextLesson } from "./NextLesson";
import { Reading } from "../Reading";

export function Pillar({ index, m }: { index: number; m: Mastery }) {
  const [open, toggle] = useState(false);
  const c = chapters[index],
    info = pillars[index];
  const next =
    c.lessons.find((id) => !rank(m, id)) ?? c.lessons.find((id) => rank(m, id) < 3) ?? c.lessons[0];
  const tool = (["safety", "inflation", "screen", "risk"] as const)[index];
  return (
    <>
      <button className="pillar-link" onClick={() => toggle(true)} aria-haspopup="dialog">
        <BookOpenText size={17} /> {c.name} <ChevronLeft size={15} />
      </button>
      {open && (
        <Sheet close={() => toggle(false)} title={c.name}>
          <div className="pillar-intro">
            <Street id={next} />
            <h3>{info.purpose}</h3>
            <p>{info.action}</p>
            <p>{info.decision}</p>
            <Watch stocks={index === 2} />
            <a href={challengeURL(m, next)} onClick={() => toggle(false)} className="book-action">
              جرّب الركن ده <ArrowLeft size={17} />
            </a>
            <a
              href={"#" + (tool === "risk" ? "risk-lab" : tool)}
              className="book-link"
              onClick={() => toggle(false)}
            >
              {info.tool}
            </a>
          </div>
        </Sheet>
      )}
    </>
  );
}

function RuleSource() {
  return (
    <details className="definition">
      <summary>مين حطّ الحدود وليه؟</summary>
      <p>
        دفتر بيحط تنبيه بدري لأن سعر السهم بيتغيّر. لو قيمة الشركة نزلت، نفس القرض يمثّل نسبة أكبر. في المثال ده
        بنستخدم حدود معيار أيوفي رقم ٢١ عشان نقيس اعتماد الشركة على القروض والفوايد بعد ما نراجع نشاطها.
      </p>
      <p>
        مثلًا، لو من كل 100 جنيه إيرادات فيه 6 جنيه فوايد بنك، النسبة 6٪، أعلى من حد 5٪. لو النشاط الأساسي نفسه
        ممنوع، النسب مش هتغيّر ده.
      </p>
      <p>
        النقطة المئوية هي الفرق بين نسبتين. من 27٪ لـ29٪ الفرق نقطتين. في بيانات السوق، دفتر بياخد النقد مع
        الأدوات اللي عليها فوايد كمقياس أوسع للاحتياط. مش كل كاش عليه فوايد. الفحص مش فتوى.
      </p>
      <Reading term="screen" />
    </details>
  );
}

export function Filters({ item }: { item?: (typeof cases)[number] }) {
  return (
    <section className="filter-key">
      <table>
        <thead>
          <tr>
            <th>النسبة</th>
            {item && <th>الشركة</th>}
            <th>تنبيه فوق</th>
            <th>الحد</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">قروض بفوايد</th>
            {item && <td>{item.debt}٪</td>}
            <td>{limits.review}٪</td>
            <td>{limits.capital}٪</td>
          </tr>
          <tr>
            <th scope="row">أرصدة بفوايد</th>
            {item && <td>{item.cash}٪</td>}
            <td>{limits.review}٪</td>
            <td>{limits.capital}٪</td>
          </tr>
          <tr>
            <th scope="row">دخل من الفوايد</th>
            {item && <td>{item.income}٪</td>}
            <td>{limits.reviewIncome}٪</td>
            <td>{limits.income}٪</td>
          </tr>
        </tbody>
      </table>
      <p>القروض والأرصدة من قيمة الشركة. الدخل من الإيرادات.</p>
      <p>التنبيه احتياط من دفتر، مش حكم شرعي.</p>
      {!item && <RuleSource />}
    </section>
  );
}

function Inspection({ t, done }: { t: Tier; done: (success: boolean) => void }) {
  const order = [(t + 1) % 3, t, (t + 2) % 3];
  const [round, advance] = useState(0);
  const [miss, setMiss] = useState(false);
  const item = cases[order[Math.min(round, 2)]];
  const expected = screenCase(item);
  return (
    <>
      <div className="practice-card">
        <div className="between">
          <b>ملف {Math.min(3, round + 1)} من 3</b>
          <span>مصنع ملابس</span>
        </div>
        <Filters item={item} />
        {round < 3 && (
          <div className="case-actions">
            {(["halal", "doubtful", "haram"] as const).map((value, i) => (
              <button
                key={value}
                onClick={() => {
                  if (value !== expected) {
                    setMiss(true);
                    return;
                  }
                  setMiss(false);
                  advance(round + 1);
                  done(round === 2);
                }}
              >
                {["كمّل الدراسة", "راجع الأرقام", "فوق الحد"][i]}
              </button>
            ))}
          </div>
        )}
        <p role="status">
          {miss
            ? item.why
            : round
              ? "صح في ملف " + round + ". " + cases[order[round - 1]].why
              : "لو عدى التنبيه، راجع. لو عدى الحد، توقّف."}
        </p>
      </div>
    </>
  );
}

function Envelopes({ done }: { done: (success: boolean) => void }) {
  const [parts, set] = useState([0, 0, 0]);
  const spare = 10 - parts.reduce((a, b) => a + b);
  function assign(i: number, d: number) {
    const next = parts.map((n, j) => (i === j ? n + d : n));
    set(next);
    done(!splitDecision(next));
  }
  return (
    <div className="practice-card">
      <b>وزّع 3,000 جنيه بعد الطوارئ</b>
      <p>احجز 900 على الأقل للابتوب و1,500 على الأقل لهدف بعيد. الفرص بحد أقصى 15٪.</p>
      <div className="pockets">
        {parts.map((n, i) => (
          <div key={i}>
            <span>{["للابتوب", "للنمو", "للفرص"][i]}</span>
            <b>{fmt(n * 300)}</b>
            <button
              disabled={!spare}
              onClick={() => assign(i, 1)}
              aria-label={"زوّد " + ["اللابتوب", "النمو", "الفرص"][i]}
            >
              +٣٠٠
            </button>
            <button
              disabled={!n}
              onClick={() => assign(i, -1)}
              aria-label={"اسحب من " + ["اللابتوب", "النمو", "الفرص"][i]}
            >
              −٣٠٠
            </button>
          </div>
        ))}
      </div>
      <p role="status">
        {spare ? "متبقي " + fmt(spare * 300) + " جنيه. " : ""}
        {splitDecision(parts) ?? "وفّرت للهدفين وفضلت جوه حدودك."}
      </p>
    </div>
  );
}

function Collect({
  id,
  count,
  step,
  choose,
}: {
  id: "shop" | "inflation" | "invest";
  count: number;
  step: number;
  choose: (n: number) => void;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const Icon = id === "inflation" ? ShoppingBag : Ticket;
  return (
    <div
      className="unit-grid collect"
      role="group"
      aria-label={id === "inflation" ? "شنط رمضان" : "أسهم"}
      style={{ gridTemplateColumns: "repeat(" + count / 2 + ",1fr)" }}
    >
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          aria-label={(id === "inflation" ? "شنطة " : "تذكرة ") + (i + 1)}
          aria-pressed={picked.includes(i)}
          onClick={() => {
            const next = picked.includes(i) ? picked.filter((n) => n !== i) : [...picked, i];
            setPicked(next);
            choose(next.length);
          }}
        >
          <Icon size={20} />
          {id === "shop" && step}
        </button>
      ))}
    </div>
  );
}

function Impact({ id, units, t }: { id: Lesson; units: number; t: Tier }) {
  if (id === "future") {
    const months = units ? runway(units * (t ? 1000 : 2000), t) : 0;
    return (
      <div className="years-fund" aria-label="سنة لكل عمود">
        {Array.from({ length: 15 }, (_, i) => (
          <i key={i}>
            <span style={{ transform: "scaleY(" + Math.max(0, Math.min(1, (months - i * 12) / 12)) + ")" }} />
          </i>
        ))}
      </div>
    );
  }
  if (id !== "risk" && id !== "profits") return null;
  return (
    <div className="income-bar">
      <span style={{ width: units * 10 + "%" }} />
    </div>
  );
}

export function Practice({
  id,
  t,
  ready,
  done,
  start,
}: {
  id: Lesson;
  t: Tier;
  ready: boolean;
  done: (success: boolean) => void;
  start: () => void;
}) {
  const [units, select] = useState(0);
  const a = id === "split" || id === "screen" ? null : activity(id, t);
  const collecting = id === "shop" || id === "inflation" || id === "invest";
  function choose(n: number) {
    select(n);
    done(!!(n && a?.outcome(n).ok));
  }
  const result = units && a ? a.outcome(units) : null;
  return (
    <>
      {id !== "screen" && id !== "split" && <Street id={id} />}
      {t !== 0 && id !== "future" ? (
        <NextLesson id={id} t={t} />
      ) : (
        <>
          <p className="story-copy">{briefing[id]}</p>
          {id === "screen" ? (
            <Inspection t={t} done={done} />
          ) : id === "split" ? (
            <Envelopes done={done} />
          ) : (
            a && (
              <div className="practice-card">
                <b>{a.goal}</b>
                <div className="between">
                  <span>
                    {collecting
                      ? id === "shop"
                        ? "كل تذكرة فيها سهمين"
                        : id === "invest"
                          ? "المس كل سهم تشتريه"
                          : "المس الشنط عشان تجمعها"
                      : a.label}
                  </span>
                  <strong>{units ? fmt(units * a.step) + " " + a.unit : "اختار تحت"}</strong>
                </div>
                {collecting ? (
                  <Collect id={id} count={a.count} step={a.step} choose={choose} />
                ) : (
                  <div
                    className="unit-grid"
                    role="group"
                    aria-label={a.label}
                    style={{ gridTemplateColumns: "repeat(" + Math.ceil(a.count / 2) + ",1fr)" }}
                  >
                    {Array.from({ length: a.count }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        className={n <= units ? "funded" : ""}
                        aria-pressed={units === n}
                        onClick={() => choose(n)}
                      >
                        {fmt(n * a.step)}
                      </button>
                    ))}
                  </div>
                )}
                <Impact id={id} t={t} units={units} />
                <div role="status" className={"live-plan" + (result?.ok ? " achieved" : "")}>
                  <strong>
                    {result?.ok && <Check size={18} />}
                    {result?.value ?? "جرّب رقم"}
                  </strong>
                  <span>{result?.feedback ?? "غيّر اختيارك وشوف النتيجة فورًا."}</span>
                </div>
              </div>
            )
          )}
        </>
      )}
      <button className="book-action" disabled={!ready} onClick={start}>
        اختبر نفسك <ArrowLeft size={18} />
      </button>
      {["shop", "profits", "price", "invest", "inflation", "split"].includes(id) && (
        <Watch stocks={id !== "inflation" && id !== "split"} />
      )}
      {id === "screen" && <RuleSource />}
      {id === "cover" && (
        <details className="definition">
          <summary>جبنا الأرقام منين؟</summary>
          <p>
            تقديرات مصر على Numbeo يوم 27 ديسمبر 2026 كانت حوالي 18,028 جنيه شهريًا للفرد من غير إيجار، و6,181
            لشقة غرفة واحدة برّه وسط المدينة. قرّبناها لـ600 في اليوم و6,200 إيجار. دي مشاركات مستخدمين،
            والأرقام بتختلف حسب المكان.
          </p>
          <a
            href="https://www.numbeo.com/cost-of-living/country_result.jsp?country=Egypt"
            target="_blank"
            rel="noreferrer"
          >
            شوف الأسعار على Numbeo <ExternalLink size={14} />
          </a>
        </details>
      )}
    </>
  );
}

export function SoundToggle({ sound, toggle }: { sound: boolean; toggle: () => void }) {
  return (
    <button className="reward-sound" aria-label="صوت المكافأة" aria-pressed={sound} onClick={toggle}>
      {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
    </button>
  );
}
export function Context({ id, m }: { id: Lesson; m: Mastery }) {
  const index = chapterIndex(id);
  return (
    <div className="pillar-context">
      <Pillar index={index} m={m} />
      <span>{pillars[index].purpose}</span>
    </div>
  );
}
