"use client";

import { useEffect, useState } from "react";
import { formatEgp, formatNumber } from "@/lib/format";
import { track } from "@/lib/analytics-client";

type Stage = 1 | 2 | 3 | 4;

const STAGES: Array<{ id: Stage; label: string }> = [
  { id: 1, label: "درع الأمان" },
  { id: 2, label: "حفظ القيمة" },
  { id: 3, label: "محرك الثروة" },
  { id: 4, label: "صندوق الفرص" },
];

function useAnimatedNumber(value: number): number {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const start = shown;
    const delta = value - start;
    if (Math.abs(delta) < 0.5) {
      setShown(value);
      return;
    }
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / 280);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(start + delta * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // shown is the animation origin; including it would restart the tween every frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return shown;
}

function Money({ value, digits = 0 }: { value: number; digits?: number }) {
  const shown = useAnimatedNumber(value);
  return <strong className="money">{formatEgp(shown, digits)}</strong>;
}

function Reading({
  href,
  source,
  title,
  takeaway,
}: {
  href: string;
  source: string;
  title: string;
  takeaway: string;
}) {
  return (
    <a className="reading" href={href} target="_blank" rel="noreferrer">
      <span className="eyebrow">{source}</span>
      <strong>{title}</strong>
      <span>{takeaway}</span>
    </a>
  );
}

function Quote({ book, line }: { book: string; line: string }) {
  return (
    <blockquote className="quote">
      <p>{line}</p>
      <cite>{book}</cite>
    </blockquote>
  );
}

export function PathFlow({
  onZakat,
  onScreener,
  onPaper,
  onTools,
}: {
  onZakat: () => void;
  onScreener: () => void;
  onPaper: () => void;
  onTools: () => void;
}) {
  const [income, setIncome] = useState(15000);
  const [expenses, setExpenses] = useState(9000);
  const [months, setMonths] = useState<3 | 6 | 9>(6);
  const [safePct, setSafePct] = useState(25);
  const [riskPct, setRiskPct] = useState(15);
  const [stage, setStage] = useState<Stage>(1);
  useEffect(() => {
    track("path_step", { step: 1 });
  }, []);
  function goStage(next: Stage) {
    setStage(next);
    track("path_step", { step: next });
    if (next === 4) track("path_completed");
  }

  const surplus = Math.max(0, income - expenses);
  const shield = expenses * months;
  const monthsToFinish = surplus > 0 ? shield / surplus : null;
  const wealthPct = Math.max(0, 100 - safePct - riskPct);
  const safeAmount = surplus * (safePct / 100);
  const wealthAmount = surplus * (wealthPct / 100);
  const riskAmount = surplus * (riskPct / 100);

  function clampMoney(value: number, max: number) {
    if (!Number.isFinite(value)) return 0;
    return Math.min(max, Math.max(0, Math.round(value)));
  }

  return (
    <section className="path">
      <div className="page-head path-head">
        <div>
          <p className="eyebrow">دفتر</p>
          <h1>تقسيم الدخل</h1>
        </div>
      </div>
      <p className="lede">اكتب رقمين. الفائض يتقسم لوحده.</p>

      <div className="path-controls">
        <label>
          دخلك الشهري (ج.م)
          <div className="slider-row">
            <input
              type="range"
              min={3000}
              max={80000}
              step={500}
              value={Math.min(80000, Math.max(3000, income))}
              onChange={(event) => setIncome(Number(event.target.value))}
              aria-label="دخلك الشهري"
            />
            <input
              inputMode="decimal"
              value={income}
              onChange={(event) => setIncome(clampMoney(Number(event.target.value), 500000))}
              aria-label="دخل شهري مباشر"
            />
          </div>
        </label>
        <label>
          مصاريفك الأساسية الشهرية (ج.م)
          <div className="slider-row">
            <input
              type="range"
              min={1000}
              max={60000}
              step={500}
              value={Math.min(60000, Math.max(1000, expenses))}
              onChange={(event) => setExpenses(Number(event.target.value))}
              aria-label="مصاريفك الأساسية"
            />
            <input
              inputMode="decimal"
              value={expenses}
              onChange={(event) => setExpenses(clampMoney(Number(event.target.value), 500000))}
              aria-label="مصروف شهري مباشر"
            />
          </div>
        </label>
        <div className="surplus-card">
          <span>فائضك الشهري</span>
          <Money value={surplus} />
        </div>
      </div>

      <div className="stage-progress" aria-hidden="true">
        <i style={{ width: `${(stage / 4) * 100}%` }} />
      </div>
      <div className="stage-pills">
        {STAGES.map((item) => (
          <button
            key={item.id}
            className={stage === item.id ? "on" : ""}
            type="button"
            onClick={() => goStage(item.id)}
          >
            <span>{item.id}</span>
            {item.label}
          </button>
        ))}
      </div>

      <article className="stage-card" key={stage}>
        {stage === 1 && (
          <>
            <p className="eyebrow">المرحلة ١</p>
            <h2>درع الأمان</h2>
            <p className="formula">مصاريفك الأساسية × {formatNumber(months, 0)} شهور</p>
            <div className="segment">
              {([3, 6, 9] as const).map((item) => (
                <button key={item} className={months === item ? "on" : ""} type="button" onClick={() => setMonths(item)}>
                  {item} شهور
                </button>
              ))}
            </div>
            <div className="stage-number">
              <Money value={shield} />
            </div>
            <p className="hint">
              بالفائض الحالي: {monthsToFinish == null ? "غير متاح" : `${formatNumber(monthsToFinish, 1)} شهر`} لإكمال الدرع.
            </p>
            <p className="rule-line">كاش سائل + ذهب فوري مثل AZ-Gold. صفر ربا، وصفر ودائع بفوايد.</p>
            <div className="reading-grid">
              <Reading
                href="https://medium.com/@themoneyreset/how-much-emergency-fund-do-you-really-need-in-2026-the-3-month-rule-is-too-simple-4c63959f73b5"
                source="Medium · 2026"
                title="How Much Emergency Fund Do You Really Need in 2026?"
                takeaway="٣ شهور معيار، مش إجابة لكل بيت. احسب صدمتك أنت."
              />
              <Reading
                href="https://medium.com/@sikandar_075/how-to-build-a-6-month-emergency-fund-on-an-average-salary-6277ecaedd07"
                source="Medium · 2026"
                title="How to Build a 6-Month Emergency Fund on an Average Salary"
                takeaway="قسّم الهدف على شهور، وسيب التحويل يحصل قبل المصروف."
              />
              <Quote
                book="خلاصة فكرة من The Psychology of Money — Morgan Housel"
                line="الادخار هو الفجوة بين اللي بتصرفه واللي بتقبضه. والكاش السايل بيشتريلك وقت تقرر فيه من غير استعجال."
              />
            </div>
            <div className="actions">
              <button className="primary" type="button" onClick={() => goStage(2)}>
                التالي: حفظ القيمة ←
              </button>
              <button className="quiet" type="button" onClick={onZakat}>
                دليل الزكاة والطوارئ
              </button>
            </div>
          </>
        )}

        {stage === 2 && (
          <>
            <p className="eyebrow">المرحلة ٢</p>
            <h2>حفظ القيمة</h2>
            <p className="formula">{formatNumber(safePct, 0)}٪ من فائضك الشهري</p>
            <label className="pct-control">
              نسبة حفظ القيمة
              <input
                type="range"
                min={20}
                max={35}
                step={1}
                value={safePct}
                onChange={(event) => setSafePct(Number(event.target.value))}
              />
            </label>
            <div className="stage-number">
              <Money value={safeAmount} />
              <span>/ شهر</span>
            </div>
            <p className="rule-line">ذهب مدعوم فعليًا بقبض فوري. ممنوع الذهب الورقي والفيوتشرز.</p>
            <div className="reading-grid">
              <Reading
                href="https://www.islamicfinanceguru.com/articles/how-to-invest-in-gold-as-a-muslim"
                source="Islamic Finance Guru"
                title="How to Invest in Gold As A Muslim"
                takeaway="الذهب ينفع كحفظ قيمة لو التملك والقبض واضحين."
              />
              <Reading
                href="https://www.islamicfinanceguru.com/articles/6-low-volatility-halal-investment-alternatives-to-stocks-and-crypto"
                source="Islamic Finance Guru"
                title="6 Low-Volatility Halal Alternatives"
                takeaway="في بدائل أهدى من السهم، بشرط تقرأ العقد مش الاسم."
              />
              <Reading
                href="https://www.islamicfinanceguru.com/articles/heres-what-happens-to-50k-when-invested-not-invested-over-20-years"
                source="Islamic Finance Guru"
                title="What Happens If You Don't Invest?"
                takeaway="الكاش الواقف والزكاة والتضخم بيغيّروا الرقم مع السنين."
              />
            </div>
            <div className="actions">
              <button className="quiet" type="button" onClick={() => goStage(1)}>
                السابق
              </button>
              <button className="primary" type="button" onClick={() => goStage(3)}>
                التالي: محرك الثروة ←
              </button>
              <button className="quiet" type="button" onClick={onZakat}>
                حاسبة الزكاة
              </button>
            </div>
          </>
        )}

        {stage === 3 && (
          <>
            <p className="eyebrow">المرحلة ٣</p>
            <h2>محرك الثروة</h2>
            <p className="formula">{formatNumber(wealthPct, 0)}٪ من فائضك الشهري</p>
            <div className="stage-number">
              <Money value={wealthAmount} />
              <span>/ شهر</span>
            </div>
            <p className="hint">النسبة دي الباقي بعد حفظ القيمة وصندوق الفرص. الافتراضي 60٪.</p>
            <p className="rule-line">أسهم نقية: الدين الربوي أقل من 30٪ من القيمة السوقية، وتطهير أي شائبة أقل من 5٪.</p>
            <div className="reading-grid">
              <Reading
                href="https://www.reddit.com/r/IslamicFinance/comments/1rk60z2/how_to_actually_screen_stocks_for_shariah/"
                source="Reddit · 2026"
                title="How to actually screen stocks for Shariah compliance"
                takeaway="أربع فلاتر، وبعدها تطهير. الاسم لوحده مش كفاية."
              />
              <Reading
                href="https://www.islamicfinanceguru.com/articles/how-to-screen-for-halal-sharia-compliant-shares"
                source="Islamic Finance Guru"
                title="How to Screen for Halal Shares"
                takeaway="النشاط الأول، وبعده نسب الدين والنقد والدخل."
              />
              <Quote
                book="خلاصة فكرة من The Simple Path to Wealth — J.L. Collins"
                line="اصرف أقل من دخلك، واستثمر الفائض بانتظام، وابعد عن الديون."
              />
            </div>
            <div className="actions">
              <button className="quiet" type="button" onClick={() => goStage(2)}>
                السابق
              </button>
              <button className="primary" type="button" onClick={onScreener}>
                استكشف الأسهم الحلال
              </button>
              <button className="quiet" type="button" onClick={() => goStage(4)}>
                التالي: صندوق الفرص ←
              </button>
            </div>
          </>
        )}

        {stage === 4 && (
          <>
            <p className="eyebrow">المرحلة ٤</p>
            <h2>صندوق الفرص والجرأة</h2>
            <p className="formula">حد أقصى {formatNumber(riskPct, 0)}٪ من فائضك الشهري</p>
            <label className="pct-control">
              سقف المخاطرة
              <input
                type="range"
                min={10}
                max={15}
                step={1}
                value={riskPct}
                onChange={(event) => setRiskPct(Number(event.target.value))}
              />
            </label>
            <div className="stage-number">
              <Money value={riskAmount} />
              <span>/ شهر</span>
            </div>
            <p className="rule-line">سقف محكوم. ممنوع الرافعة، والعقود الآجلة، والشورت، وعملات القمار.</p>
            <div className="reading-grid">
              <Reading
                href="https://www.investopedia.com/articles/financial-theory/08/core-satellite-investing.asp"
                source="Investopedia"
                title="Core-Satellite Investing Strategy"
                takeaway="الأساس ثابت، والجزء الجريء صغير ومحدود."
              />
              <Reading
                href="https://medium.com/@plutuscapital/crypto-as-a-satellite-allocation-how-sophisticated-investors-should-actually-think-about-it-d257a71108f1"
                source="Medium · 2026"
                title="Core Wealth vs Opportunity Capital"
                takeaway="الجزء عالي التقلب يتقفل في نسبة صغيرة، والخسارة فيه متلمسش معيشتك."
              />
              <Quote
                book="خلاصة فكرة من Antifragile — Nassim Nicholas Taleb"
                line="احمِ معظم ثروتك في أصول صلبة، وخلي المخاطرة المحسوبة في شريحة صغيرة تعرف تخسرها."
              />
            </div>
            <div className="actions">
              <button className="quiet" type="button" onClick={() => goStage(3)}>
                السابق
              </button>
              <button className="primary" type="button" onClick={onPaper}>
                جرّب التداول التدريبي (100,000 ج.م افتراضي)
              </button>
              <button className="quiet" type="button" onClick={onTools}>
                افتح كل الأدوات
              </button>
            </div>
          </>
        )}
      </article>
    </section>
  );
}
