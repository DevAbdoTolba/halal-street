import { useState } from "react";
import { ArrowLeft, Pencil } from "lucide-react";
import { budget, example, type Plan } from "@/lib/journey";
import { parseMoney } from "@/lib/ledger";
import { AmountField } from "../NotebookForms";
import { Choices, Definition, Frame, AmountControl, fmt, money } from "./Controls";

const questions = [
  ["معاك كام تقدر تستخدمهم دلوقتي؟", "السيولة المتاحة للطوارئ، من غير فلوس الإيجار والفواتير المحجوزة."],
  ["محتاج كام عشان تعدّي الشهر؟", "احسب الأكل والسكن والمواصلات والأقساط وأي التزامات أساسية."],
  ["وبيدخلك كام تقريبًا؟", "لو دخلك متغيّر جرّب تقدير شهر هادي. ولو مفيش دخل اكتب صفر."],
];
const labels = ["فلوس متاحة", "أساسيات الشهر", "دخل الشهر"];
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
  function move(n: number) {
    setStep(n);
    setError("");
  }
  const answers = values.map(
    (value, i) =>
      i !== step &&
      value !== undefined &&
      (i < step || values.every((n) => n != null)) && (
        <button className="answer-line" key={i} onClick={() => move(i)}>
          {labels[i]}{" "}
          <span>
            {money(value)} <Pencil size={14} />
          </span>
        </button>
      ),
  );
  if (step < 3)
    return (
      <main className="experiment book-width">
        <a href="#cover" className="book-link crumb">
          رجوع للتجربة
        </a>
        {answers}
        <h1>{questions[step][0]}</h1>
        <p>
          {initial && step === 1
            ? "ده تقدير مصروف 30 يوم من التجربة. عدّله عشان يشمل كل الأساسيات."
            : questions[step][1]}
        </p>
        {!demo && step === 0 && latest !== undefined && (
          <p>آخر رصيد عندك {money(latest)}. حدّد منه الجزء المتاح بس.</p>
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
            setValues(updated);
            if (step !== 0) setSaving(undefined);
            const next = updated.findIndex((v) => v == null);
            move(next < 0 ? 3 : next);
          }}
        >
          <AmountField
            label={labels[step]}
            initial={values[step] ?? (step === 1 ? initial?.spending : undefined)}
            error={error}
          />
          <button className="book-action">
            {step === 2 || values.every((n) => n != null) ? "شوف الحسبة" : "كمّل"} <ArrowLeft />
          </button>
        </form>
        <p className="small-note">الأرقام الشخصية بتفضل على متصفحك. لسه ما حفظناش حاجة.</p>
      </main>
    );

  const fill = spending ? Math.min(1, cash / (spending * months)) : 0;
  return (
    <Frame
      lesson="safety"
      title={demo ? "شوف الأمان في المثال" : "درع الأمان بتاعك"}
      next={demo ? (net <= 0 ? "جرّب لو حصل ظرف" : "جرّب التضخم") : "احفظ الخطة في الدفتر"}
      action={() => save(draft)}
      extra={
        <a className="book-link" href={demo ? "#safety" : "#journey"}>
          {demo ? "احسبها بفلوسي" : "استكشف من غير حفظ"}
        </a>
      }
    >
      {answers}
      <p>
        {net < 0 ? "ناقصك" : "بيتبقّى لك"} <b>{money(Math.abs(net))}</b> في الشهر.
        {result.days != null
          ? " الفلوس المتاحة تكفّيك حوالي " + fmt(result.days) + " يوم بحساب الشهر 30 يوم."
          : " دخل مصاريفك عشان نحسب مدة التغطية."}
      </p>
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
      <div className="jot envelope">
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
        <div>
          <strong>
            {result.gap ? "فاضل " + money(result.gap) : spending ? "غطّيت الهدف" : "مفيش مصاريف مسجّلة"}
          </strong>
          {result.gap > 0 && (
            <p>
              {result.monthsLeft
                ? "هتكمّل المبلغ في " + result.monthsLeft + " شهر لو فضلت على نفس الخطة."
                : "لسه مفيش مبلغ شهري للطوارئ. تقدر تجرّب تغيير المصاريف."}
            </p>
          )}
          <progress aria-label="نسبة تغطية الطوارئ" max={1} value={fill} />
        </div>
      </div>
      {available > 0 && result.gap > 0 && (
        <AmountControl
          label="تحط كام للطوارئ كل شهر؟"
          min={0}
          max={available / 100}
          step={0.01}
          value={draft.saving / 100}
          onChange={(n) => setSaving(Math.round(n * 100))}
        />
      )}
      <p className="small-note">
        {demo
          ? "مثال للتجربة بس، مش هيتسجّل في رصيدك."
          : latest == null
            ? "هنحفظ المبلغ المتاح كأول رصيد، والمصاريف والدخل كتقديرات منفصلة."
            : "تعديل الخطة مش بيغيّر سجل رصيدك."}
      </p>
      <Definition term="emergency" />
    </Frame>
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
