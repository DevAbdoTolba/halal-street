"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { effectiveAnnualRate, flatAnnualRate, solveMonthlyRate } from "@/lib/finance-math";
import { formatNumber, formatPct, NA, parsePositive } from "@/lib/format";

function Step({
  index,
  title,
  state,
  last,
  children,
}: {
  index: number;
  title: string;
  state: "todo" | "active" | "done";
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`step ${state}`}>
      <div className="step-rail">
        <span className="step-num">{index}</span>
        {!last && <i className="step-line" />}
      </div>
      <div className="step-body">
        {state !== "done" && <h2 className="step-title">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

function SummaryLine({ text, onEdit }: { text: string; onEdit: () => void }) {
  return (
    <div className="step-summary">
      <span>{text}</span>
      <button className="quiet" type="button" onClick={onEdit}>
        تعديل
      </button>
    </div>
  );
}

export function Finance({ usdRate }: { usdRate: number }) {
  const [currency, setCurrency] = useState<"egp" | "usd">("egp");
  const [step, setStep] = useState(1);
  const [amount, setAmount] = useState("");
  const [duration, setDuration] = useState("");
  const [unit, setUnit] = useState<"years" | "months">("years");
  const [installment, setInstallment] = useState("");
  const fx = usdRate > 0 ? usdRate : 53.83;

  const amountValue = parsePositive(amount);
  const durationValue = parsePositive(duration);
  const installmentValue = parsePositive(installment);
  const months =
    durationValue == null ? null : unit === "years" ? durationValue * 12 : durationValue;
  const monthlyRate =
    amountValue != null && installmentValue != null && months != null
      ? solveMonthlyRate(amountValue, installmentValue, months)
      : null;
  const apr = monthlyRate == null ? null : effectiveAnnualRate(monthlyRate) * 100;
  const totalPaid = installmentValue != null && months != null ? installmentValue * months : null;
  const cost = totalPaid != null && amountValue != null ? totalPaid - amountValue : null;
  const flat = amountValue != null && totalPaid != null && months != null ? flatAnnualRate(amountValue, totalPaid, months) : null;

  function money(value: number | null): string {
    if (value == null || !Number.isFinite(value)) return NA;
    return currency === "usd" ? `${formatNumber(value)} $` : `${formatNumber(value)} ج.م`;
  }

  function switchCurrency(next: "egp" | "usd") {
    if (next === currency) return;
    const convert = (value: string) => {
      const parsed = parsePositive(value);
      if (parsed == null) return value;
      const converted = next === "usd" ? parsed / fx : parsed * fx;
      return String(Number(converted.toFixed(2)));
    };
    setAmount(convert(amount));
    setInstallment(convert(installment));
    setCurrency(next);
  }

  function nextFrom(current: number, value: number | null, event?: FormEvent) {
    event?.preventDefault();
    if (value == null || value <= 0) return;
    setStep(current + 1);
  }

  return (
    <section>
      <div className="page-head">
        <h1>حاسبة التمويل</h1>
      </div>
      <div className="assumptions">
        <span className="field-label">العملة</span>
        <div className="segment">
          <button className={currency === "egp" ? "on" : ""} type="button" onClick={() => switchCurrency("egp")}>
            ج.م
          </button>
          <button className={currency === "usd" ? "on" : ""} type="button" onClick={() => switchCurrency("usd")}>
            $
          </button>
        </div>
      </div>
      <div className="stepper">
        <Step index={1} title="مبلغ التمويل" state={step === 1 ? "active" : "done"}>
          {step === 1 ? (
            <form className="stack" onSubmit={(event) => nextFrom(1, amountValue, event)}>
              <p className="question">كم مبلغ التمويل؟</p>
              <input className="hero-input" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoFocus />
              <button className="primary" type="submit">التالي</button>
            </form>
          ) : (
            <SummaryLine text={`1 · مبلغ التمويل: ${money(amountValue)}`} onEdit={() => setStep(1)} />
          )}
        </Step>
        <Step index={2} title="مدة التمويل" state={step === 2 ? "active" : step > 2 ? "done" : "todo"}>
          {step < 2 ? (
            <p className="hint">حدد المدة بالسنوات أو الأشهر.</p>
          ) : step === 2 ? (
            <form className="stack" onSubmit={(event) => nextFrom(2, months, event)}>
              <p className="question">ما مدة التمويل؟</p>
              <div className="segment">
                <button className={unit === "years" ? "on" : ""} type="button" onClick={() => setUnit("years")}>سنوات</button>
                <button className={unit === "months" ? "on" : ""} type="button" onClick={() => setUnit("months")}>أشهر</button>
              </div>
              <input className="hero-input" value={duration} onChange={(e) => setDuration(e.target.value)} inputMode="decimal" placeholder={unit === "years" ? "عدد السنوات" : "عدد الأشهر"} />
              <button className="primary" type="submit">التالي</button>
            </form>
          ) : (
            <SummaryLine
              text={`2 · مدة التمويل: ${months == null ? NA : `${formatNumber(months, 0)} شهرًا`}`}
              onEdit={() => setStep(2)}
            />
          )}
        </Step>
        <Step index={3} title="القسط الشهري" state={step === 3 ? "active" : step > 3 ? "done" : "todo"}>
          {step < 3 ? (
            <p className="hint">أدخل القسط الشهري بعد المبلغ والمدة.</p>
          ) : step === 3 ? (
            <form className="stack" onSubmit={(event) => nextFrom(3, installmentValue, event)}>
              <p className="question">كم القسط الشهري؟</p>
              <input className="hero-input" value={installment} onChange={(e) => setInstallment(e.target.value)} inputMode="decimal" />
              <button className="primary" type="submit">احسب المعدل الفعلي</button>
            </form>
          ) : (
            <SummaryLine text={`3 · القسط الشهري: ${money(installmentValue)}`} onEdit={() => setStep(3)} />
          )}
        </Step>
        <Step index={4} title="معدل التمويل الفعلي" state={step === 4 ? "active" : "todo"} last>
          {step < 4 ? (
            <p className="hint">يظهر المعدل بعد المبلغ والمدة والقسط.</p>
          ) : (
            <div className="stack">
              {monthlyRate == null ? (
                <p className="error">القسط لا يغطي المبلغ خلال المدة، أو المدخلات غير كافية لحساب معدل.</p>
              ) : (
                <div className="plan-head">
                  <div>
                    <div className="muted small">المعدل السنوي الفعلي</div>
                    <strong>{formatPct(apr)}</strong>
                  </div>
                  <div className="result-row">
                    <span>المعدل الثابت المبسط</span>
                    <strong>{flat == null ? NA : formatPct(flat * 100)}</strong>
                  </div>
                  <div className="result-row">
                    <span>إجمالي المدفوع</span>
                    <strong>{money(totalPaid)}</strong>
                  </div>
                  <div className="result-row">
                    <span>الربح / التكلفة الإجمالية</span>
                    <strong>{money(cost)}</strong>
                  </div>
                </div>
              )}
              <p className="hint">
                المعدل الفعلي هو معدل الفائدة المركبة الشهري الذي يجعل القيمة الحالية للأقساط مساوية لمبلغ التمويل، ثم يُحوَّل إلى معدل سنوي.
                المعدل الثابت يقسم التكلفة على أصل المبلغ وعلى عدد السنوات، لذلك يبدو أقل من المعدل الفعلي عندما تُسدد الأقساط على مدار المدة.
              </p>
              <div className="surface">
                <h2 className="step-title">تنبيه شرعي</h2>
                <p className="small">
                  المرابحة الإسلامية، إذا صحت أركانها، بيع لأصل مملوك ومقبوض بثمن معلوم وأجل معلوم، والربح جزء من ثمن البيع لا زيادة مشروطة على قرض نقدي.
                  أما القرض النقدي الذي تُشترط فيه زيادة على أصل الدين فهو ربا، ولو سُمي تمويلًا أو قسطًا ثابتًا.
                  هذا الحساب يقيس تكلفة السداد فقط، ولا يحكم على عقد بعينه. راجع العقد مع جهة موثوقة قبل الالتزام.
                </p>
              </div>
            </div>
          )}
        </Step>
      </div>
    </section>
  );
}
