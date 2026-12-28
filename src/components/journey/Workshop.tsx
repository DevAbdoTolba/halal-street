import { useState } from "react";
import { Calculator } from "lucide-react";
import { Sheet } from "../NotebookForms";
import { emptyLedger } from "@/lib/ledger";
import { type Lesson, budget, example, calendarAmounts } from "@/lib/journey";
import { maxDailyEgp, parseMoney } from "@/lib/money";
import { toolNames } from "@/lib/practice";
import { AmountControl, fmt, money } from "./Controls";
import { Labs } from "./Labs";

function ScratchBudget({ id }: { id: "cover" | "split" | "safety" }) {
  const [cash, setCash] = useState(id === "cover" ? 16100 : 12000);
  const [rent, setRent] = useState(6200);
  const [cost, setCost] = useState(id === "cover" ? 600 : 12000);
  const [months, setMonths] = useState(3);
  const [income, setIncome] = useState(18000);
  const [saving, setSaving] = useState(3000);
  const [preserve, setPreserve] = useState(25);
  const [growth, setGrowth] = useState(60);
  const [opportunity, setOpportunity] = useState(15);
  if (id === "cover")
    return (
      <>
        <div className="jot">
          <strong>
            {rent > cash
              ? "الإيجار أكبر من الرصيد"
              : fmt(calendarAmounts((Math.round(cash * 100) - Math.round(rent * 100)) / 100, cost).days) +
                " يوم كامل"}
          </strong>
        </div>
        <AmountControl label="معاك" value={cash} onChange={setCash} />
        <AmountControl label="محجوز للإيجار" value={rent} onChange={setRent} />
        <AmountControl label="مصروف اليوم" min={0.01} max={maxDailyEgp} value={cost} onChange={setCost} />
      </>
    );
  const plan = {
    ...example,
    preserve,
    growth,
    opportunity,
    cash: Math.round(cash * 100),
    income: Math.round(income * 100),
    spending: Math.round(cost * 100),
    months,
    saving: Math.round(saving * 100),
  };
  const b = budget(plan);
  return (
    <>
      <div className="jot">
        {id !== "split" && (
          <>
            {" "}
            <strong>{b.gap ? "ناقصك " + money(b.gap) : "غطّيت الهدف"}</strong>
            <p>
              {b.monthsLeft
                ? "هتوصله بعد " + fmt(b.monthsLeft) + " شهر"
                : b.gap
                  ? "مفيش مبلغ مخصّص للطوارئ"
                  : ""}
            </p>
          </>
        )}
        <p>بعد الطوارئ تقدر تقسّم {money(b.available)}</p>
      </div>
      <AmountControl label="الدخل" value={income} onChange={setIncome} />
      <AmountControl label="الأساسيات" min={0.01} value={cost} onChange={setCost} />
      {id === "split" ? (
        <>
          <AmountControl label="للطوارئ" value={saving} onChange={setSaving} />
          <AmountControl
            unit="٪"
            label={"حفظ القيمة · " + money(b.preserve)}
            value={preserve}
            max={100 - growth - opportunity}
            onChange={setPreserve}
          />
          <AmountControl
            unit="٪"
            label={"النمو · " + money(b.growth)}
            value={growth}
            max={100 - preserve - opportunity}
            onChange={setGrowth}
          />
          <AmountControl
            unit="٪"
            label={"الفرص · " + money(b.opportunity)}
            value={opportunity}
            max={Math.min(15, 100 - preserve - growth)}
            onChange={setOpportunity}
          />
          <p>باقي {money(b.free)}. قلّل نسبة عشان تزوّد التانية.</p>
        </>
      ) : (
        <>
          <AmountControl label="محوش للطوارئ" value={cash} onChange={setCash} />
          <AmountControl label="هدفك" unit="شهر" value={months} min={1} max={12} onChange={setMonths} />
          <AmountControl label="تحويش كل شهر" value={saving} onChange={setSaving} />
        </>
      )}
    </>
  );
}

function CalculatorPad({ use }: { use?: (v: string) => void }) {
  const [screen, show] = useState("0");
  const [left, store] = useState<number | null>(null);
  const [op, choose] = useState("");
  const [fresh, setFresh] = useState(true);
  const copyValue = Number.isFinite(Number(screen)) ? String(Number(Number(screen).toFixed(2))) : "";
  function key(k: string) {
    if (k === "C") {
      store(null);
      choose("");
      setFresh(true);
      show("0");
      return;
    }
    if (!Number.isFinite(Number(screen))) return;
    if (k === "⌫") {
      if (!fresh) show(screen.slice(0, -1) || "0");
      return;
    }
    if (/[0-9.]/.test(k)) {
      const raw = fresh ? "" : screen;
      if (raw.length >= 14 || (k === "." && raw.includes("."))) return;
      show(k === "." && !raw ? "0." : raw === "0" && k !== "." ? k : raw + k);
      setFresh(false);
      return;
    }
    if (k === "%") {
      show(String(Number((Number(screen) / 100).toPrecision(13))));
      setFresh(true);
      return;
    }
    if (fresh && op && k !== "=") {
      choose(k);
      return;
    }
    const n = Number(screen);
    const result =
      left === null ? n : op === "+" ? left + n : op === "−" ? left - n : op === "×" ? left * n : left / n;
    if (!Number.isFinite(result)) {
      show("اضغط C");
      return;
    }
    show(String(Number(result.toPrecision(13))));
    setFresh(true);
    store(k === "=" ? null : result);
    choose(k === "=" ? "" : k);
  }
  return (
    <div className="calc-pad" dir="ltr">
      <small>
        {left ?? ""} {op}
      </small>
      <output aria-live="polite">{screen}</output>
      <div>
        {["C", "⌫", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "="].map(
          (k) => (
            <button type="button" key={k} onClick={() => key(k)}>
              {k}
            </button>
          ),
        )}
      </div>
      {use && (
        <button
          className="book-link"
          disabled={!!op || parseMoney(copyValue) === null}
          onClick={() => use(copyValue)}
        >
          انسخ الرقم للإجابة{" "}
          {copyValue !== screen && !op && parseMoney(copyValue) !== null && " (" + copyValue + ")"}
        </button>
      )}
    </div>
  );
}

export function Workshop({ id, use }: { id: Lesson; use?: (v: string) => void }) {
  const [open, toggle] = useState(false);
  const [pad, switchMode] = useState(false);
  return (
    <>
      <button className="book-link" aria-haspopup="dialog" onClick={() => toggle(true)}>
        <Calculator size={16} />
        {toolNames[id]}
      </button>
      {open && (
        <Sheet title="جرّب من غير حفظ" close={() => toggle(false)}>
          <div className="lab-tabs">
            <button aria-pressed={!pad} onClick={() => switchMode(false)}>
              {toolNames[id]}
            </button>
            <button aria-pressed={pad} onClick={() => switchMode(true)}>
              آلة حاسبة
            </button>
          </div>
          <div hidden={pad} className="experiment in-sheet">
            {id === "cover" || id === "safety" || id === "split" ? (
              <ScratchBudget id={id} />
            ) : (
              <Labs ledger={emptyLedger} id={id} embedded finish={() => {}} />
            )}
          </div>
          <div hidden={!pad}>
            <CalculatorPad
              use={
                use
                  ? (v) => {
                      use(v);
                      toggle(false);
                    }
                  : undefined
              }
            />
          </div>
          <button className="book-action" onClick={() => toggle(false)}>
            ارجع للتحدّي
          </button>
        </Sheet>
      )}
    </>
  );
}
