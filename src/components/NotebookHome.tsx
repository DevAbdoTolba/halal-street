"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, CalendarDays, ChevronLeft, LockKeyhole, Minus, PenLine, Pencil, Target } from "lucide-react";
import { byDay, cairoDay, displayDate, emptyLedger, ledgerKey, progress, readLedger, type Entry, type Ledger } from "@/lib/ledger";
import { NotebookHeader } from "./NotebookHeader";
import { EntryForm, GoalForm, SettingsPanel, Sheet } from "./NotebookForms";

type Panel = "new" | "goal" | "settings" | Entry;

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
function Money({ amount }: { amount: number }) {
  return <span className="egp"><bdi dir="ltr">{number.format(amount / 100)}</bdi> <small>ج.م</small></span>;
}

function Change({ amount }: { amount: number }) {
  const Icon = amount > 0 ? ArrowUpRight : amount < 0 ? ArrowDownLeft : Minus;
  return <span className={`balance-change ${amount < 0 ? "down" : ""}`}>
    <Icon />{amount === 0 ? "نفس الرصيد" : <>{amount > 0 ? "زيادة" : "أقل"} <Money amount={Math.abs(amount)} /></>}
  </span>;
}

function BalanceLine({ entries }: { entries: Entry[] }) {
  const recent = entries.slice(0, 12).reverse();
  const values = recent.map(e => e.amount);
  const low = Math.min(...values);
  const range = Math.max(...values) - low;
  const points = values.map((v, i) => [8 + i * 384 / (values.length - 1), range ? 105 - (v - low) * 90 / range : 60]);
  return <div className="balance-line">
    <svg viewBox="0 0 400 125" role="img" aria-label="تغيّر الرصيد من الأقدم على اليسار للأحدث على اليمين">
      <path d="M8 15H392 M8 60H392 M8 105H392" stroke="var(--line)" strokeDasharray="4 5" />
      <polyline points={points.join(" ")} fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="3" />
      {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill="var(--bg)" stroke="currentColor" strokeWidth="3">
        <title>{displayDate(recent[i].day, { day: "numeric", month: "long" })} · {number.format(values[i] / 100)} ج.م</title>
      </circle>)}
    </svg>
    <div className="between"><span>آخر تسجيل</span><span>من <Money amount={values[0]} /></span></div>
  </div>;
}

function JournalRows({ entries, limit, edit }: { entries: Entry[]; limit?: number; edit: (entry: Entry) => void }) {
  return (
    <div className="book-rows">
      {entries.slice(0, limit).map((entry, index) => (
        <button key={entry.id} onClick={() => edit(entry)}>
          <span className="entry-description">
            <span>{displayDate(entry.day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
            {entry.note && <bdi>{entry.note}</bdi>}
          </span>
          <span className="entry-number">
            <Money amount={entry.amount} />
            {entries[index + 1] && <Change amount={entry.amount - entries[index + 1].amount} />}
          </span>
          <Pencil aria-label="تعديل" />
        </button>
      ))}
    </div>
  );
}

function FirstPage({ save, error }: { save: (entry: Entry) => void; error: string }) {
  return (
    <main className="welcome book-width">
      <div className="welcome-copy">
        <div className="first-line">
          <svg width="31" height="28" viewBox="0 0 31 28" aria-hidden="true">
            <path d="M5 2l2 11M18 5l-5 10M27 17l-11 4" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3.5" />
          </svg>
          أول صفحة في دفترك
        </div>
        <h1>معاك كام <span>دلوقتي؟
          <svg viewBox="0 0 198 16" preserveAspectRatio="none" aria-hidden="true"><path d="M3 11Q69 -4 190 6Q199 9 194 11Q85 6 8 15Q0 16 3 11" fill="currentColor" /></svg>
        </span></h1>
        <p>اكتب المبلغ اللي معاك، حتى لو رقم تقريبي.</p>
        <EntryForm save={save} first />
        {error && <p className="book-error" role="alert">{error}</p>}
        <div className="local-note"><LockKeyhole />بياناتك محفوظة على جهازك بس</div>
      </div>
      <Image className="cairo-print" alt="" src="/cairo.webp" width={1312} height={1199} unoptimized priority />
    </main>
  );
}

function Overview({ ledger, open }: { ledger: Ledger; open: (panel: Panel) => void }) {
  const { entries, goal } = ledger;
  const latest = entries[0];
  const { change, suggestGoal, remaining } = progress(ledger);
  const advice = change === null ? "دي نقطة البداية. سجّل رصيدك تاني بعد أسبوع عشان تشوف الفرق."
    : change < 0 ? "الرصيد قلّ. جرّب تفتكر إيه اتغيّر واكتبه في ملاحظة جنب التسجيل."
    : change === 0 ? "رصيدك زي آخر مرة. لو دخل لك مبلغ وصرفته، سجّل ده في ملاحظة."
    : "رصيدك زاد عن آخر مرة. الزيادة ممكن تكون من دخل جديد أو من مصاريف أقل.";
  return <main className="journal book-width">
    <div className="overview">
      <div>
        <div className="book-date"><CalendarDays />{displayDate(latest.day, { day: "numeric", month: "long", year: "numeric" })}</div>
        <h1>آخر رصيد سجّلته</h1>
        <div className="big-number"><Money amount={latest.amount} /></div>
        {change !== null && <div className="compare"><Change amount={change} /> عن التسجيل اللي قبله</div>}
        <button type="button" className="book-action" onClick={() => open("new")}><PenLine />حدّث دفتري</button>
      </div>
      {entries.length > 1 ? <BalanceLine entries={entries} /> :
        <Image className="cairo-print" alt="" src="/cairo.webp" width={1312} height={1199} unoptimized />}
    </div>
    <p className="lesson">{advice}</p>
    {goal && remaining !== null && <section className="goal-progress">
      <div className="between">
        <h2><Target />{goal.name}</h2>
        <button className="book-link" onClick={() => open("goal")}><Pencil />تعديل الهدف</button>
      </div>
      <progress value={Math.min(latest.amount, goal.target)} max={goal.target} aria-label="التقدم نحو الهدف" />
      <div className="between">
        <span>هدفك <Money amount={goal.target} /></span>
        {remaining ? <span>فاضل <Money amount={remaining} /></span> : <strong>وصلت لهدفك!</strong>}
      </div>
    </section>}
    {suggestGoal && <button className="book-link suggest" onClick={() => open("goal")}><Target />رصيدك بيزيد. حدّد هدف للتوفير</button>}
    <div className="between">
      <h2>آخر التسجيلات</h2>
      <a className="book-link" href="#history">السجل كله <ArrowLeft /></a>
    </div>
    <JournalRows entries={entries} limit={3} edit={open} />
  </main>;
}

const storageMessage = "مش قادرين نوصل لبيانات الدفتر. راجع مساحة الجهاز وصلاحيات التخزين في المتصفح.";
export function NotebookHome() {
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [history, setHistory] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const raw = useRef<string | null>(null);

  useEffect(() => {
    function navigate() {
      setHistory(location.hash === "#history");
      setPanel(location.hash === "#settings" ? "settings" : null);
      window.scrollTo(0, 0);
    }
    function load() {
      try {
        const value = localStorage.getItem(ledgerKey);
        const next = value === null ? emptyLedger : readLedger(value, cairoDay());
        raw.current = value;
        setLedger(next);
        setError("");
      } catch {
        setError(storageMessage);
        setLedger(null);
      }
    }
    function sync(event: StorageEvent) {
      if (event.key === ledgerKey || event.key === null) {
        load();
        setPanel(null);
      }
    }
    navigate();
    load();
    window.addEventListener("hashchange", navigate);
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", load);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", load);
    };
  }, []);

  function close() {
    setPanel(null);
    if (location.hash === "#settings") window.history.replaceState(null, "", "/");
  }

  function commit(next: Ledger, message = "") {
    try {
      if (localStorage.getItem(ledgerKey) !== raw.current) {
        setError("الدفتر اتغيّر في صفحة تانية. حدّث الصفحة قبل ما تحفظ.");
        return;
      }
      const json = JSON.stringify(next);
      localStorage.setItem(ledgerKey, json);
      raw.current = json;
      setLedger(next);
      setError("");
      setNotice(message);
      close();
    } catch { setError(storageMessage); }
  }

  function save(entry: Entry) {
    if (!ledger) return;
    const exists = ledger.entries.some(row => row.id === entry.id);
    const entries = exists ? ledger.entries.map(row => row.id === entry.id ? entry : row) : [entry, ...ledger.entries];
    const rows = byDay(entries);
    commit({ ...ledger, entries: rows }, rows[0].id !== entry.id ? "اتحفظ التسجيل في السجل حسب تاريخه" : "");
  }

  const current = panel && typeof panel === "object" ? panel : undefined;
  return <div className="notebook-app" data-clarity-mask="true">
    <NotebookHeader section={history ? "history" : "home"} settings={() => setPanel("settings")} />
    {!ledger ? <main className="journal book-width" role="status">{error || "بنفتح دفترك…"}</main>
      : history ? <main className="journal book-width">
        <div className="between"><h1>سجل الرصيد</h1>
          <a className="book-link" href="#home">دفتري <ChevronLeft /></a>
        </div>
        {ledger.entries.length ? <JournalRows entries={ledger.entries} edit={setPanel} /> :
          <div className="empty-history"><p>لسه مفيش تسجيلات. أول ما تسجّل رصيدك هتلاقيه هنا.</p>
            <a className="book-action" href="#home">ابدأ دفتري <ArrowLeft /></a></div>}
      </main> : ledger.entries.length ? <Overview ledger={ledger} open={setPanel} />
        : <FirstPage save={save} error={error} />}
    {notice && <div className="book-notice" role="status">{notice}</div>}
    {ledger && panel && <Sheet key={current?.id ?? String(panel)} close={close}
      title={panel === "settings" ? "إعدادات الدفتر" : panel === "goal" ? "هدف التوفير" : current ? "تعديل التسجيل" : "معاك كام دلوقتي؟"}>
      {panel === "settings" ? <SettingsPanel ledger={ledger} restore={next => commit(next, "تم استرجاع الدفتر")} goal={() => setPanel("goal")} />
        : panel === "goal" ? <GoalForm goal={ledger.goal} save={goal => commit({ ...ledger, goal })} />
        : <EntryForm initial={current} save={save} remove={current ? () => commit({ ...ledger, entries: ledger.entries.filter(e => e.id !== current.id) }) : undefined} />}
      {error && <p role="alert" className="book-error">{error}</p>}
    </Sheet>}
  </div>;
}
