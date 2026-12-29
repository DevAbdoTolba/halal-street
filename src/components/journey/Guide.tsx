import { useState } from "react";
import { ArrowLeft, BookOpen, CirclePlay, Coins, Shield, Sprout, Tent } from "lucide-react";
import { chapters, type Lesson } from "@/lib/journey";
import { pillars } from "@/lib/practice";
import { chapterIndex } from "./Artwork";

const icons = [Shield, Coins, Sprout, Tent];
const questions = ["لو المرتب اتأخّر؟", "لو الأسعار غليت؟", "أشارك في شركة إزاي؟", "أقدر أخاطر بكام؟"];
const branches = [
  [
    ["أيام من غير دخل", "#cover"],
    ["صندوق الطوارئ", "#safety"],
    ["مصاريف مفاجئة", "#shock"],
  ],
  [
    ["تأثير الغلا", "#inflation"],
    ["فرق بيع وشراء الدهب", "#gold"],
  ],
  [
    ["ملكية الأسهم", "#shop"],
    ["الأرباح", "#profits"],
    ["تقييم السهم", "#price"],
    ["الفحص الشرعي", "#screen"],
    ["تداول تجريبي", "/tools#screener"],
    ["التقاعد", "/tools#retire"],
  ],
  [
    ["جرّب الخسارة", "#risk-lab"],
    ["وزّع الفائض", "#split"],
  ],
];
const key = "daftar-map-seen-v1";
let visited = false;
export function needsGuide() {
  try {
    return !visited && !localStorage.getItem(key);
  } catch {
    return !visited;
  }
}
function markSeen() {
  visited = true;
  try {
    localStorage.setItem(key, "1");
  } catch {
    /* Remember for this session. */
  }
}
export function Watch({ stocks }: { stocks: boolean }) {
  return (
    <a
      className="watch-guide"
      target="_blank"
      rel="noreferrer"
      href={"https://www.youtube.com/watch?v=" + (stocks ? "p7HKvqRI_Bo" : "PHe0bXAIuk0")}
    >
      <CirclePlay size={20} />
      <span>
        {stocks ? "البورصة بتشتغل إزاي؟" : "فلوسك بتروح لمين لما بتصرف؟"}
        <small>{stocks ? "TED-Ed" : "Ray Dalio"} · يوتيوب بالإنجليزي</small>
      </span>
    </a>
  );
}

export function Guide({ lesson, close, direct }: { lesson: Lesson; close: () => void; direct: boolean }) {
  const [index, select] = useState(chapterIndex(lesson));
  return (
    <main className="quest-page book-width field-guide">
      <h1>رحلتك مع الفلوس</h1>
      <p>مرتبك نزل. قبل ما تصرفه، فكّر في ٤ أسئلة. افتح كل ركن وشوف هيساعدك في إيه.</p>
      <div className="map-tree">
        <BookOpen className="map-root" size={36} />
        <div className="map-forks">
          {chapters.map((c, i) => {
            const Icon = icons[i];
            return (
              <button
                key={c.name}
                className={"tone-" + i}
                aria-pressed={index === i}
                onClick={() => select(i)}
              >
                <Icon size={23} />
                <b>
                  {i + 1} · {c.name}
                </b>
                <small>{questions[i]}</small>
              </button>
            );
          })}
        </div>
      </div>
      <section key={index} className={"map-example tone-" + index} aria-live="polite">
        <b>{pillars[index].purpose}</b>
        <p>{pillars[index].action}</p>
        <nav aria-label="أدوات الركن">
          {branches[index].map(([name, url]) => (
            <a key={url} href={url} onClick={markSeen}>
              {name} <ArrowLeft size={14} />
            </a>
          ))}
        </nav>
      </section>
      <button
        className="book-action"
        onClick={() => {
          markSeen();
          close();
        }}
      >
        {direct ? "ابدأ الدرس" : "شوف الدروس والتحديات"} <ArrowLeft size={19} />
      </button>
      <div className="guide-films">
        <Watch stocks={false} />
        <Watch stocks />
      </div>
      <details className="definition">
        <summary>وبعد الاستثمار؟ التطهير والزكاة</summary>
        <p>
          لو جزء من دخل الشركة جاي من فوايد مثلًا، راجع نسبة التطهير مع جهة شرعية. حاسبة التطهير بتقدّر المبلغ
          اللي تخرجه بناءً على النسبة دي.
        </p>
        <a className="book-link" href="/tools#purify" onClick={markSeen}>
          احسب التطهير <ArrowLeft size={15} />
        </a>
        <p>الزكاة حساب تاني. بتعتمد على نوع المال وقيمته ومرور سنة هجرية في حالات زي المدّخرات.</p>
        <a className="book-link" href="/tools#zakat" onClick={markSeen}>
          حاسبة الزكاة <ArrowLeft size={15} />
        </a>
      </details>
    </main>
  );
}
