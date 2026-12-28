import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, Check, Download, Target, Trash2, Upload, X } from "lucide-react";
import { cairoDay, parseMoney, readLedger, validDay, type Entry, type Ledger } from "@/lib/ledger";

export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>(".amount-box input")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="book-sheet" aria-labelledby={heading} onCancel={close}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div>
        <div className="between">
          <h2 id={heading}>{title}</h2>
          <button type="button" className="round" aria-label="إغلاق" onClick={close}><X /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function AmountField({ initial, label, error }: { initial?: number; label: string; error: string }) {
  const feedback = useId();
  const [length, setLength] = useState(initial == null ? 0 : String(initial / 100).length);
  return (
    <>
      <div className="amount-box">
        <input name="amount" aria-label={label} autoComplete="off" inputMode="decimal" dir="ltr"
          onChange={event => setLength(event.currentTarget.value.length)}
          style={{ "--amount-width": Math.max(1, length * 0.68) } as React.CSSProperties}
          placeholder="0.00" defaultValue={initial == null ? "" : initial / 100}
          aria-invalid={!!error} aria-describedby={error ? feedback : undefined} />
        <span>ج.م</span>
      </div>
      {error && <p id={feedback} role="alert" className="book-error">{error}</p>}
    </>
  );
}

export function EntryForm({ initial, save, remove, first = false }: {
  initial?: Entry; save: (entry: Entry) => void; remove?: () => void; first?: boolean;
}) {
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = parseMoney(String(form.get("amount")));
    const day = String(form.get("day") ?? cairoDay());
    if (amount === null) {
      setError("اكتب رصيد من صفر لأقل من 10 مليار جنيه، وبحد أقصى رقمين بعد العلامة.");
      return;
    }
    if (!validDay(day, cairoDay())) {
      setError("اختار تاريخ النهارده أو يوم قبله.");
      return;
    }
    setError("");
    save({
      id: initial?.id ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"),
      amount, day, note: String(form.get("note") ?? "").trim(),
    });
  }

  if (deleting) return <Confirmation text="تمسح التسجيل ده من الدفتر؟" action="امسح التسجيل" cancel={() => setDeleting(false)} confirm={remove!} />;
  return (
    <form onSubmit={submit} className="book-form">
      <AmountField initial={initial?.amount} label="الرصيد بالجنيه المصري" error={error} />
      {!first && <>
        <label>ملاحظة (اختياري)
          <input name="note" maxLength={200} defaultValue={initial?.note} placeholder="إيه اللي اتغيّر؟" />
        </label>
        <label>التاريخ
          <input type="date" name="day" min="1900-01-01" max={cairoDay()} required defaultValue={initial?.day ?? cairoDay()} />
        </label>
      </>}
      <button type="submit" className="book-action">
        {first ? <>ابدأ دفتري <ArrowLeft /></> : <>{initial ? "احفظ التعديل" : "سجّل رصيدي"} <Check /></>}
      </button>
      {remove && <button className="book-link danger" type="button" onClick={() => setDeleting(true)}><Trash2 />مسح التسجيل</button>}
    </form>
  );
}

function Confirmation({ text, action, confirm, cancel }: { text: string; action: string; confirm: () => void; cancel: () => void }) {
  return <div className="book-form">
    <p>{text}</p>
    <button type="button" className="book-action destructive" onClick={confirm}>{action}</button>
    <button type="button" className="book-link" onClick={cancel}>إلغاء</button>
  </div>;
}

export function GoalForm({ goal, save }: { goal: Ledger["goal"]; save: (next: Ledger["goal"]) => void }) {
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  if (deleting) return <Confirmation text="تمسح الهدف؟ تسجيلاتك هتفضل زي ما هي." action="امسح الهدف" confirm={() => save(null)} cancel={() => setDeleting(false)} />;
  return (
    <form className="book-form" onSubmit={e => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      const target = parseMoney(String(data.get("amount")));
      const name = String(data.get("name")).trim();
      if (!target) return setError("اكتب هدف أكبر من صفر وأقل من 10 مليار جنيه.");
      save({ target, name: name || "هدف التوفير" });
    }}>
      <p>عايز رصيدك يوصل لكام؟ هنقارن آخر رصيد سجّلته بالمبلغ ده.</p>
      <AmountField initial={goal?.target} label="الرصيد المستهدف" error={error} />
      <label>اسم الهدف (اختياري)<input name="name" placeholder="مثلاً، فلوس للطوارئ" maxLength={50} defaultValue={goal?.name} /></label>
      <button type="submit" className="book-action">احفظ الهدف<Check /></button>
      {goal && <button type="button" className="book-link danger" onClick={() => setDeleting(true)}><Trash2 />مسح الهدف</button>}
    </form>
  );
}

export function SettingsPanel({ ledger, goal, restore }: { ledger: Ledger; goal: () => void; restore: (next: Ledger) => void }) {
  const [backup, setBackup] = useState<Ledger | null>(null);
  const [error, setError] = useState("");
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(ledger)], { type: "application/json" }));
    link.download = `daftar-${cairoDay()}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  if (backup) return <Confirmation text={`النسخة فيها ${backup.entries.length} تسجيل. استرجاعها هيستبدل التسجيلات والهدف والخطة والتقدّم. متأكد؟`}
    action="استبدل الدفتر" cancel={() => setBackup(null)} confirm={() => restore(backup)} />;
  return (
    <div className="book-settings">
      {ledger.entries.length > 0 && <button onClick={goal}><Target />هدف التوفير</button>}
      <p>رصيدك وملاحظاتك وخطتك وتقدّمك محفوظين في المتصفح ده بس. لو مسحت بياناته أو غيّرت الجهاز هتحتاج نسخة احتياطية. احتفظ بالملف في مكان آمن.</p>
      <button onClick={download}><Download />نزّل نسخة احتياطية</button>
      <label><Upload />استرجع نسخة من ملف
        <input type="file" accept=".json,application/json" onChange={async e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            setBackup(readLedger(await file.text(), cairoDay()));
            setError("");
          } catch { setError("الملف ده مش نسخة سليمة من دفتر. بياناتك ما اتغيّرتش."); }
        }} />
      </label>
      {error && <p role="alert" className="book-error">{error}</p>}
    </div>
  );
}
