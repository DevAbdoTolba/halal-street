"use client";

import { moveScreen } from "@/lib/motion";
import { useEffect, useRef, useState } from "react";
import { StartupStatus } from "./StartupStatus";
import Image from "next/image";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  Minus,
  PenLine,
  Pencil,
  Target,
} from "lucide-react";
import {
  byDay,
  cairoDay,
  displayDate,
  emptyLedger,
  ledgerKey,
  progress,
  readLedger,
  type Entry,
  type Ledger,
} from "@/lib/ledger";
import { budget } from "@/lib/journey";
import { JourneyPage, NextDiscovery } from "./journey/Journey";
import { track } from "@/lib/analytics-client";
import { NotebookHeader } from "./NotebookHeader";
import { EntryForm, GoalForm, SettingsPanel, Sheet } from "./NotebookForms";

type Panel = "new" | "goal" | "settings" | Entry;

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
function Money({ amount }: { amount: number }) {
  const formatted = number.format(amount / 100);
  return (
    <span className="egp" style={{ "--amount-width": formatted.length * 0.64 + 1.4 } as React.CSSProperties}>
      <bdi dir="ltr">{formatted}</bdi> <small>ج.م</small>
    </span>
  );
}

function Change({ amount }: { amount: number }) {
  const Icon = amount > 0 ? ArrowUpRight : amount < 0 ? ArrowDownLeft : Minus;
  return (
    <span className={`balance-change ${amount < 0 ? "down" : ""}`}>
      <Icon />
      {amount === 0 ? (
        "نفس الرصيد"
      ) : (
        <>
          {amount > 0 ? "زيادة" : "أقل"} <Money amount={Math.abs(amount)} />
        </>
      )}
    </span>
  );
}

function BalanceLine({ entries }: { entries: Entry[] }) {
  const recent = entries.slice(0, 12).reverse();
  const values = recent.map((e) => e.amount);
  const low = Math.min(...values);
  const range = Math.max(...values) - low;
  const points = values.map((v, i) => [
    8 + (i * 384) / (values.length - 1),
    range ? 105 - ((v - low) * 90) / range : 60,
  ]);
  return (
    <div className="balance-line">
      <svg viewBox="0 0 400 125" role="img" aria-label="تغيّر الرصيد من الأقدم على اليسار للأحدث على اليمين">
        <path d="M8 15H392 M8 60H392 M8 105H392" stroke="var(--line)" strokeDasharray="4 5" />
        <polyline
          points={points.join(" ")}
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="3"
        />
        {points.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="5" fill="var(--bg)" stroke="currentColor" strokeWidth="3">
            <title>
              {displayDate(recent[i].day, { day: "numeric", month: "long" })} ·{" "}
              {number.format(values[i] / 100)} ج.م
            </title>
          </circle>
        ))}
      </svg>
      <div className="between">
        <span>آخر تسجيل</span>
        <span>
          من <Money amount={values[0]} />
        </span>
      </div>
    </div>
  );
}

function JournalRows({
  entries,
  limit,
  edit,
}: {
  entries: Entry[];
  limit?: number;
  edit: (entry: Entry) => void;
}) {
  return (
    <div className="book-rows">
      {entries.slice(0, limit).map((entry, index) => (
        <button key={entry.id} onClick={() => edit(entry)}>
          <span className="entry-description">
            <span>
              {displayDate(entry.day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </span>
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

function Overview({
  ledger,
  open,
  commit,
}: {
  ledger: Ledger;
  commit: (ledger: Ledger) => boolean;
  open: (panel: Panel) => void;
}) {
  const { entries, goal } = ledger;
  const latest = entries[0];
  const { change, suggestGoal, remaining } = progress(ledger);
  const plan = ledger.journey.plan;
  const b = plan ? budget(plan, latest?.amount ?? 0) : null;
  if (!latest)
    return (
      <main className="journal book-width">
        <h1>دفتري</h1>
        <p>تجاربك محفوظة لوحدها. ابدأ سجّل فلوسك لما تحب.</p>
        <a className="book-action" href="#safety">
          احسبها بفلوسي <ArrowLeft />
        </a>
        <NextDiscovery ledger={ledger} commit={commit} />
        <a className="book-link" href="#cover">
          جرّب حسبة الأيام
        </a>
      </main>
    );
  return (
    <main className="journal book-width">
      <div className="overview">
        <div>
          <div className="book-date">
            <CalendarDays />
            {displayDate(latest.day, { day: "numeric", month: "long", year: "numeric" })}
          </div>
          <h1>آخر رصيد سجّلته</h1>
          <div className="big-number">
            <Money amount={latest.amount} />
          </div>
          {change !== null && (
            <div className="compare">
              <Change amount={change} /> عن التسجيل اللي قبله
            </div>
          )}
          {b && (
            <a href="#safety" className="book-link crumb">
              {b.days == null ? "راجع مصاريفك" : "احتياطي يكفي " + b.days + " يوم"} · تعديل الخطة <Pencil />
            </a>
          )}
          {plan && b && b.days != null && latest.amount > plan.cash && (
            <a className="book-link crumb" href="#safety">
              لو كل الرصيد متاح هيكفي {Math.floor((latest.amount * 30) / plan.spending)} يوم. راجع المبلغ
              المتاح
            </a>
          )}
          {entries.at(-1)?.amount === 100 && (
            <div className="first-coin">
              <b>١</b> أهو بدأنا
            </div>
          )}
          <button type="button" className="book-action" onClick={() => open("new")}>
            <PenLine />
            حدّث دفتري
          </button>
        </div>
        {entries.length > 1 ? (
          <BalanceLine entries={entries} />
        ) : (
          <Image className="cairo-print" alt="" src="/cairo.webp" width={1312} height={1199} unoptimized />
        )}
      </div>
      <NextDiscovery ledger={ledger} commit={commit} />
      {b && (
        <a className="book-link crumb" href="#split">
          تقسيمة الشهر · المتاح بعد الطوارئ <Money amount={b.available} />
        </a>
      )}
      {goal && remaining !== null && (
        <section className="goal-progress">
          <div className="between">
            <h2>
              <Target />
              {goal.name}
            </h2>
            <button className="book-link" onClick={() => open("goal")}>
              <Pencil />
              تعديل الهدف
            </button>
          </div>
          <progress
            value={Math.min(latest.amount, goal.target)}
            max={goal.target}
            aria-label="التقدم نحو الهدف"
          />
          <div className="between">
            <span>
              هدفك <Money amount={goal.target} />
            </span>
            {remaining ? (
              <span>
                فاضل <Money amount={remaining} />
              </span>
            ) : (
              <strong>وصلت لهدفك!</strong>
            )}
          </div>
        </section>
      )}
      {suggestGoal && (
        <button className="book-link suggest" onClick={() => open("goal")}>
          <Target />
          رصيدك بيزيد. حدّد هدف للتوفير
        </button>
      )}
      <div className="between">
        <h2>آخر التسجيلات</h2>
        <a className="book-link" href="#history">
          السجل كله <ArrowLeft />
        </a>
      </div>
      <JournalRows entries={entries} limit={3} edit={open} />
    </main>
  );
}

const storageMessage = "مش قادرين نوصل لبيانات الدفتر. راجع مساحة الجهاز وصلاحيات التخزين في المتصفح.";
export function NotebookHome() {
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [page, setPage] = useState("home");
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
    function navigate(event?: HashChangeEvent) {
      const page = location.hash.slice(1) || "home";
      const render = () => {
        setPage(page);
        setPanel(page === "settings" ? "settings" : null);
      };
      if (event) moveScreen(render);
      else render();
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
    if (raw.current) track("journey_return");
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
    if (location.hash === "#settings") {
      window.history.replaceState(null, "", "/");
      setPage("home");
    }
  }

  function commit(next: Ledger, message = ""): boolean {
    try {
      if (localStorage.getItem(ledgerKey) !== raw.current) {
        setError("الدفتر اتغيّر في صفحة تانية. حدّث الصفحة قبل ما تحفظ.");
        return false;
      }
      const json = JSON.stringify(next);
      localStorage.setItem(ledgerKey, json);
      raw.current = json;
      setLedger(next);
      setError("");
      setNotice(message);
      close();
      return true;
    } catch {
      setError(storageMessage);
      return false;
    }
  }

  function save(entry: Entry) {
    if (!ledger) return;
    const exists = ledger.entries.some((row) => row.id === entry.id);
    const entries = exists
      ? ledger.entries.map((row) => (row.id === entry.id ? entry : row))
      : [entry, ...ledger.entries];
    const rows = byDay(entries);
    commit({ ...ledger, entries: rows }, rows[0].id !== entry.id ? "اتحفظ التسجيل في السجل حسب تاريخه" : "");
  }

  const current = panel && typeof panel === "object" ? panel : undefined;
  return (
    <div className="notebook-app" data-clarity-mask="true">
      <NotebookHeader
        section={["history", "home", "settings"].includes(page) ? "home" : "journey"}
        settings={() => setPanel("settings")}
      />
      {!ledger ? (
        error ? (
          <main className="startup book-width">
            <p role="alert">{error}</p>
            <button className="book-action" onClick={() => location.reload()}>حاول تاني</button>
          </main>
        ) : <StartupStatus label="بنفتح دفترك…" />
      ) : page === "history" ? (
        <main className="journal book-width">
          <div className="between">
            <h1>سجل الرصيد</h1>
            <a className="book-link" href="#home">
              دفتري <ChevronLeft />
            </a>
          </div>
          {ledger.entries.length ? (
            <JournalRows entries={ledger.entries} edit={setPanel} />
          ) : (
            <div className="empty-history">
              <p>لسه مفيش تسجيلات. أول ما تسجّل رصيدك هتلاقيه هنا.</p>
              <a className="book-action" href="#home">
                ابدأ دفتري <ArrowLeft />
              </a>
            </div>
          )}
        </main>
      ) : (page === "home" || page === "settings") &&
        (ledger.entries.length || ledger.journey.done.length || Object.keys(ledger.mastery).length || ledger.journey.active) ? (
        <Overview ledger={ledger} open={setPanel} commit={commit} />
      ) : (
        <JourneyPage key={page} page={page} ledger={ledger} commit={commit} />
      )}
      {error && ledger && !panel && (
        <div className="book-notice" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="book-notice" role="status">
          {notice}
        </div>
      )}
      {ledger && panel && (
        <Sheet
          key={current?.id ?? String(panel)}
          close={close}
          title={
            panel === "settings"
              ? "إعدادات الدفتر"
              : panel === "goal"
                ? "هدف التوفير"
                : current
                  ? "تعديل التسجيل"
                  : "معاك كام دلوقتي؟"
          }
        >
          {panel === "settings" ? (
            <SettingsPanel
              ledger={ledger}
              restore={(next) => commit(next, "تم استرجاع الدفتر")}
              goal={() => setPanel("goal")}
            />
          ) : panel === "goal" ? (
            <GoalForm goal={ledger.goal} save={(goal) => commit({ ...ledger, goal })} />
          ) : (
            <EntryForm
              initial={current}
              save={save}
              remove={
                current
                  ? () => commit({ ...ledger, entries: ledger.entries.filter((e) => e.id !== current.id) })
                  : undefined
              }
            />
          )}
          {error && (
            <p role="alert" className="book-error">
              {error}
            </p>
          )}
        </Sheet>
      )}
    </div>
  );
}
