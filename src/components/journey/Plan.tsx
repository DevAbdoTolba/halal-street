import { useState } from "react";
import { ArrowLeft, ArrowRight, Pencil } from "lucide-react";
import { moveScreen } from "@/lib/motion";
import { budget, example, type Plan } from "@/lib/journey";
import { parseMoney } from "@/lib/ledger";
import { AmountField } from "../NotebookForms";
import { Choices, Definition, Frame, AmountControl, amountsReady, fmt, money } from "./Controls";

const questions = [
  [
    "لو دخلك وقف، معاك كام؟",
    "الإيجار قرب ومفيش مرتب جاي. احسب اللي تقدر تسحبه فورًا، من غير أي مبلغ حجزته لفواتير تانية.",
  ],
  ["أساسيات الشهر بكام؟", "لو قعدت شهر من غير شغل، هتحتاج كام للإيجار والأكل والمواصلات والعلاج وأي أقساط؟"],
  [
    "بيجيلك كام في الشهر؟",
    "اكتب دخلك بعد الخصومات. لو دخلك بيتغيّر، اختار شهر دخله قليل. ولو مفيش، اكتب صفر.",
  ],
];
const labels = ["المتاح", "أساسيات الشهر", "دخل الشهر"];
export function SafetyPlan({
  plan,
  latest,
  demo,
  initial,
  save,
}: {
  plan: Plan | null;
  latest?: number;
  demo?: Plan;
  initial?: Plan;
  save: (p: Plan) => void;
}) {
  const [step, setStep] = useState(demo || plan ? 3 : 0);
  const [values, setValues] = useState([
    demo?.cash ?? (plan ? Math.min(plan.cash, latest ?? plan.cash) : (latest ?? initial?.cash)),
    demo?.spending ?? plan?.spending,
    demo?.income ?? plan?.income,
  ]);
  const [months, setMonths] = useState(demo?.months ?? plan?.months ?? 1);
  const [saving, setSaving] = useState<number | undefined>(demo ? undefined : plan?.saving);
  const [error, setError] = useState("");
  const [cash = 0, spending = 0, income = 0] = values;
  const net = income - spending;
  const available = Math.max(0, net);
  const draft = {
    ...(demo ?? plan ?? example),
    cash,
    spending,
    income,
    months,
    saving: Math.min(available, saving ?? available),
  };
  const result = budget(draft);
  const editing = values.every((n) => n != null);
  function move(n: number, update?: () => void) {
    moveScreen(() => {
      update?.();
      setStep(n);
      setError("");
    }, n < step);
  }
  if (step < 3)
    return (
      <main className="experiment book-width safety-question">
        <div className="between">
          {editing || step > 0 ? (
            <button className="book-link" onClick={() => move(editing ? 3 : step - 1)}>
              <ArrowRight size={18} /> {editing ? "رجوع للحسبة" : "السابق"}
            </button>
          ) : (
            <a className="book-link" href="#cover">
              <ArrowRight size={18} /> رجوع للتجربة
            </a>
          )}
          <span className="step-meter">
            {editing ? (
              "تعديل " + labels[step]
            ) : (
              <>
                خطوة {step + 1} من 3
                {[0, 1, 2].map((i) => (
                  <i key={i} data-filled={i <= step} />
                ))}
              </>
            )}
          </span>
        </div>
        <h1>{questions[step][0]}</h1>
        <p>
          {initial && step === 1
            ? "حسبنا مصروف 30 يوم. ضيف الإيجار والأقساط لو مش داخلين في مصروف اليوم."
            : questions[step][1]}
        </p>
        {!demo && step === 0 && latest !== undefined && (
          <p>آخر رصيد مسجّل {money(latest)}. اختار منه الجزء المتاح.</p>
        )}
        <form
          key={step}
          onSubmit={(e) => {
            e.preventDefault();
            const n = parseMoney(String(new FormData(e.currentTarget).get("amount")));
            if (n === null) {
              setError("اكتب مبلغ من صفر لأقل من 10 مليار جنيه، لحد رقمين بعد العلامة.");
              return;
            }
            if (step === 0 && !demo && latest !== undefined && n > latest) {
              setError("المتاح للطوارئ ما ينفعش يزيد عن رصيدك " + money(latest) + ".");
              return;
            }
            const updated = values.map((v, i) => (i === step ? n : v));
            const next = updated.findIndex((v) => v == null);
            move(next < 0 ? 3 : next, () => {
              setValues(updated);
              if (step !== 0 && n !== values[step]) setSaving(undefined);
            });
          }}
        >
          <AmountField
            label={labels[step]}
            initial={values[step] ?? (step === 1 ? initial?.spending : undefined)}
            error={error}
          />
          <button className="book-action">
            {step === 2 || editing ? "شوف الحسبة" : "كمّل"} <ArrowLeft />
          </button>
        </form>
        <p className="small-note">أرقامك بتفضل على المتصفح ده.</p>
        {step === 0 && <Definition term="emergency" />}
      </main>
    );

  const target = spending * months;
  const fill = target ? Math.min(1, cash / target) : 0;
  const remaining = result.monthsLeft;
  const duration =
    remaining === 1
      ? "شهر"
      : remaining === 2
        ? "شهرين"
        : fmt(remaining ?? 0) + (remaining && remaining <= 10 ? " شهور" : " شهر");
  return (
    <main className="experiment book-width safety-result">
      <a className="book-link crumb" href="#journey">
        <ArrowRight /> رحلتي / درع الأمان {demo && "· مثال"}
      </a>
      <div className="envelope">
        <div>
          <h1>لو دخلك وقف النهارده</h1>
          <div className="coverage">
            {result.days == null ? (
              <button className="book-link" onClick={() => move(1)}>
                حدّد مصاريفك عشان نحسب المدّة
              </button>
            ) : (
              <>
                فلوسك تكفّيك{" "}
                <strong>
                  <bdi dir="ltr">{fmt(result.days)}</bdi> يوم
                </strong>
              </>
            )}
          </div>
        </div>
        <svg viewBox="0 0 150 130" aria-hidden="true">
          <path d="M5 54L75 5l70 49v67H5Z" fill="#d6ab54" stroke="#164c3d" strokeWidth="3" />
          <rect
            x="16"
            y={63 - 42 * fill}
            width="118"
            height="55"
            rx="4"
            fill="#509472"
            stroke="#164c3d"
            strokeWidth="3"
          />
          <circle cx="75" cy={88 - 42 * fill} r="15" fill="#f9e8af" />
          <path
            d="M5 54l70 43 70-43v67H5Zm0 67 52-35m88 35L93 86"
            fill="#ffdf95"
            stroke="#164c3d"
            strokeWidth="3"
          />
        </svg>
      </div>
      <div className="safety-amounts" role="group" aria-label="عدّل أرقامك بالجنيه">
        {values.map((n, i) => (
          <button
            key={i}
            className="answer-line"
            onClick={() => move(i)}
            aria-label={"تعديل " + labels[i] + "، " + money(n ?? 0)}
          >
            <span>
              {labels[i]} <Pencil size={12} />
            </span>
            <bdi
              dir="ltr"
              style={{ fontSize: "clamp(10px, " + 146 / fmt((n ?? 0) / 100).length + "cqw, 19px)" }}
            >
              {fmt((n ?? 0) / 100)}
            </bdi>
          </button>
        ))}
      </div>
      {target > 0 && (
        <section className="safety-goal">
          <div className="between">
            <h2>تحب تأمّن كام شهر؟</h2>
            <b>{money(target)}</b>
          </div>
          <Choices
            label="هدف الطوارئ"
            options={[
              [1, "شهر"],
              [3, "٣ شهور"],
              [6, "٦ شهور"],
              [9, "٩ شهور"],
            ]}
            selected={months}
            change={setMonths}
          />
          <div
            className="goal-track"
            role="progressbar"
            aria-label="نسبة تغطية الطوارئ"
            aria-valuenow={Math.floor(fill * 100)}
          >
            <i style={{ transform: "scaleX(" + fill + ")" }} />
          </div>
          <div className="goal-status" aria-live="polite" aria-atomic="true">
            <b>{result.gap ? "فاضل " + money(result.gap) : "غطّيت الهدف"}</b>
            <span>
              {!result.gap
                ? cash === target
                  ? "المبلغ مظبوط"
                  : "زيادة " + money(cash - target)
                : remaining
                  ? "هتوصله في " + duration
                  : available
                    ? "اختار مبلغ تحوّشه"
                    : "مفيش فائض شهري حاليًا"}
            </span>
          </div>
        </section>
      )}
      {available > 0 && target > 0 ? (
        <details className="definition saving-edit">
          <summary>
            فائض الشهر {money(available)} ·{" "}
            {draft.saving === available ? "عدّل التحويش" : "تحوّش " + money(draft.saving)} <Pencil size={14} />
          </summary>
          <AmountControl
            label="أقصى مبلغ كل شهر"
            min={0}
            max={available / 100}
            step={0.01}
            value={draft.saving / 100}
            onChange={(n) => setSaving(Math.round(n * 100))}
          />
          <p>
            {result.gap
              ? "المطلوب الشهر ده " + money(result.emergency) + "، والباقي " + money(result.available) + "."
              : "غطّيت الهدف، فمش محتاج تحوّش للطوارئ الشهر ده."}
          </p>
        </details>
      ) : (
        <p className="safety-net">
          {net < 0 ? "ناقصك" : "بيتبقّى لك"} <b>{money(Math.abs(net))}</b> شهريًا بعد الأساسيات
        </p>
      )}
      <p className="small-note">
        {demo
          ? "مثال للتجربة، مش هيغيّر رصيدك."
          : latest == null
            ? "المبلغ المتاح هيتسجّل كأول رصيد في دفترك."
            : "تعديل الخطة مش بيغيّر سجل رصيدك."}
      </p>
      <div className="lesson-actions">
        <button
          className="book-action"
          onClick={(e) => {
            if (amountsReady(e.currentTarget)) save(draft);
          }}
        >
          {demo ? (net <= 0 ? "جرّب لو حصل ظرف" : "جرّب التضخم") : "احفظ الخطة في الدفتر"}{" "}
          <ArrowLeft size={20} />
        </button>
        <a className="book-link" href={demo ? "#safety" : "#journey"}>
          {demo ? "احسبها بفلوسي" : "استكشف من غير حفظ"}
        </a>
        <a className="book-link" href="#challenge/safety">
          جرّب التحدي
        </a>
      </div>
      <Definition term="emergency" />
      <details className="definition">
        <summary>حسبناها إزاي؟</summary>
        <p>
          بنقسم الفلوس المتاحة على مصاريف الشهر الأساسية ونضرب في 30. بنعرض الأيام الكاملة بس، على أساس إن
          مصاريفك ثابتة.
        </p>
        <p>
          الهدف هو تكلفة الشهور اللي اخترتها. لو لسه فيه فرق، بنحسب المدة على أساس إنك هتحوّش من اللي بيتبقّى كل
          شهر، لحد ما تغطّيه.
        </p>
      </details>
    </main>
  );
}

export function Split({
  plan,
  balance,
  finish,
}: {
  plan: Plan | null;
  balance?: number;
  finish: (p: Plan) => void;
}) {
  const [draft, set] = useState(
    plan ?? { ...example, cash: example.spending, preserve: 25, growth: 60, opportunity: 15 },
  );
  const b = budget(draft, plan ? (balance ?? 0) : undefined);
  const rows = [
    ["preserve", "حفظ القيمة"],
    ["growth", "محرك الثروة"],
    ["opportunity", "صندوق الفرص"],
  ] as const;
  return (
    <Frame
      lesson="split"
      title="كل جنيه ليه مكان"
      next={plan ? "احفظ التقسيمة" : "ارجع لدفتري"}
      action={() => finish(draft)}
      extra={
        <a href="#safety" className="book-link">
          عدّل خطة الأمان
        </a>
      }
    >
      <p>
        {plan ? "من خطتك" : "مثال تعليمي بعد اكتمال الأمان، تقدر تغيّره"}. الأول بنشيل للطوارئ، وبنقسّم الباقي
        بس.
      </p>
      <div className="jot">
        <div className="between">
          <span>درع الأمان الشهر ده</span>
          <b>{money(b.emergency)}</b>
        </div>
        <div className="between">
          <span>المتاح بعده</span>
          <b>{money(b.available)}</b>
        </div>
      </div>
      {b.gap > b.emergency && <p>لسه فيه عجز في الاحتياطي. الأولوية تكملته قبل أي مخاطرة.</p>}
      {!b.available && <p>مفيش فائض للتقسيم دلوقتي. النسب هتطبّق لما يتوفّر فائض.</p>}
      {rows.map(([key, label]) => (
        <div key={key}>
          <AmountControl
            label={label + " · " + money(b[key])}
            min={0}
            max={Math.min(
              key === "opportunity" ? 15 : 100,
              100 - draft.preserve - draft.growth - draft.opportunity + draft[key],
            )}
            unit="٪"
            value={draft[key]}
            onChange={(v) => set({ ...draft, [key]: v })}
          />
        </div>
      ))}
      <p>من غير تخصيص {money(b.free)}. قلّل ظرف عشان تزوّد التاني. الفرص اختيارية من صفر لـ ١٥٪.</p>
      <details className="definition">
        <summary>إيه الفرق بين الأظرف؟</summary>
        <p>
          حفظ القيمة لفلوس عايز تحافظ على قوتها الشرائية. النمو لهدف بعيد يستحمل طلوع ونزول. الفرص لتجربة
          محدودة تقدر تتحمل خسارتها، وممكن تسيبه صفر.
        </p>
        <a href="#gold">جرّب الدهب</a> · <a href="#future">خطّة التقاعد</a> · <a href="#risk">اختبر الخسارة</a>
      </details>
      <a className="book-link crumb" href="/tools#finance">
        عندك قسط؟ احسب تكلفته
      </a>
    </Frame>
  );
}
