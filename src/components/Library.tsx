"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics-client";
import { ARTICLES, BOOK_LINKS, findLibraryItem, GUIDES, type LibraryItem } from "@/lib/library-content";
import { formatEgp, formatNumber, formatPct, parsePositive } from "@/lib/format";
import type { Stock } from "@/lib/types";

type Progress = { item_id: string; scroll_pct: number; completed: boolean; last_read_at: string };
type Note = { id: string; item_id: string | null; body: string; updated_at: string };
type LibraryTab = "blueprint" | "articles" | "books";

const RULES = [
  "لا تستثمر مال الطوارئ في سهم.",
  "افحص الحكم الشرعي قبل السعر.",
  "الدين بفائدة يُسدد قبل زيادة الاستثمار.",
  "العائد التاريخي ليس افتراض الخطة.",
  "الشراء الدوري بمبلغ ثابت خير من مطاردة القاع.",
  "طهّر الدخل غير المتوافق عند تحقق شرطه.",
  "أعد الفحص عندما تتغير القوائم.",
  "لا تجعل الاستهلاك الظاهر معيار قرارك.",
  "اكتب سبب الشراء قبل التنفيذ.",
  "راجع الخطة عند تغير البيت أو الدخل.",
];

export function Library({ stocks }: { stocks: Stock[] }) {
  const [tab, setTab] = useState<LibraryTab>("blueprint");
  const [openId, setOpenIdState] = useState<string | null>(null);
  function setOpenId(id: string | null) {
    setOpenIdState(id);
    if (id) track("library_opened", { id });
  }
  const [progress, setProgress] = useState<Progress[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [notesOpen, setNotesOpen] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState("");

  async function reload() {
    const res = await fetch("/api/reading");
    if (!res.ok) return;
    const data = (await res.json()) as { progress: Progress[]; notes: Note[] };
    setProgress(data.progress);
    setNotes(data.notes);
  }

  useEffect(() => {
    void reload();
  }, []);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const openItem = openId ? findLibraryItem(openId) : null;
  const resume = progress.find((item) => !item.completed && item.scroll_pct > 2);

  return (
    <section>
      <div className="page-head">
        <h1>المكتبة ووصية المدير المالي</h1>
      </div>
      <div className="segment" style={{ marginBottom: 14 }}>
        <button className={tab === "blueprint" ? "on" : ""} type="button" onClick={() => { setTab("blueprint"); setOpenId(null); }}>
          وصية المدير المالي
        </button>
        <button className={tab === "articles" ? "on" : ""} type="button" onClick={() => { setTab("articles"); setOpenId(null); }}>
          المقالات والبحوث
        </button>
        <button className={tab === "books" ? "on" : ""} type="button" onClick={() => { setTab("books"); setOpenId(null); }}>
          الكتب والمصادر
        </button>
      </div>

      {resume && !openItem && (
        <button className="quiet resume" type="button" onClick={() => setOpenId(resume.item_id)}>
          متابعة القراءة · {findLibraryItem(resume.item_id)?.title ?? resume.item_id}
          <i style={{ width: `${Math.min(100, resume.scroll_pct)}%` }} />
        </button>
      )}

      {openItem ? (
        <Reader
          item={openItem}
          initial={progress.find((item) => item.item_id === openItem.id)?.scroll_pct ?? 0}
          onBack={() => setOpenId(null)}
          onProgress={(scroll, completed) => {
            void fetch("/api/reading", {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ item_id: openItem.id, scroll_pct: scroll, completed }),
            }).then(() => reload());
          }}
        />
      ) : tab === "blueprint" ? (
        <Blueprint stocks={stocks} />
      ) : tab === "articles" ? (
        <ItemList items={ARTICLES} progress={progress} onOpen={setOpenId} />
      ) : (
        <div className="stack">
          <ItemList items={GUIDES} progress={progress} onOpen={setOpenId} />
          <div className="stack">
            {BOOK_LINKS.map((book) => (
              <div className="source-row" key={book.id}>
                <div>
                  <strong>{book.title}</strong>
                  <div className="name">{book.author}</div>
                  <p className="hint">{book.note}</p>
                </div>
                <div className="actions">
                  <a className="quiet" href={book.href} target="_blank" rel="noreferrer">
                    المصدر الرسمي
                  </a>
                  {book.guideId && (
                    <button className="quiet" type="button" onClick={() => setOpenId(book.guideId)}>
                      الدليل
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <label className="quiet-file">
            فتح ملف PDF من جهازك
            <input
              type="file"
              accept="application/pdf"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (pdfUrl) URL.revokeObjectURL(pdfUrl);
                setPdfUrl(URL.createObjectURL(file));
                setPdfName(file.name);
              }}
            />
          </label>
          {pdfUrl && (
            <div className="stack">
              <p className="hint">{pdfName}</p>
              <iframe className="pdf-frame" title={pdfName} src={pdfUrl} />
            </div>
          )}
        </div>
      )}

      <button className={`notes-tab ${notesOpen ? "open" : ""}`} type="button" onClick={() => setNotesOpen(true)}>
        ملاحظاتي
      </button>
      {notesOpen && (
        <NotesDrawer
          notes={notes}
          currentId={openId}
          onClose={() => setNotesOpen(false)}
          onChange={(next) => setNotes(next)}
        />
      )}
    </section>
  );
}

function ItemList({
  items,
  progress,
  onOpen,
}: {
  items: LibraryItem[];
  progress: Progress[];
  onOpen: (id: string) => void;
}) {
  return (
    <div className="stack">
      {items.map((item) => {
        const row = progress.find((entry) => entry.item_id === item.id);
        return (
          <button className="source-row" key={item.id} type="button" onClick={() => onOpen(item.id)}>
            <div>
              <strong>{item.title}</strong>
              <p className="hint">{item.blurb}</p>
              {row && (
                <div className="read-bar" aria-hidden="true">
                  <i style={{ width: `${row.completed ? 100 : row.scroll_pct}%` }} />
                </div>
              )}
            </div>
            <span className="quiet">{row?.completed ? "مكتمل" : row ? "متابعة" : "اقرأ"}</span>
          </button>
        );
      })}
    </div>
  );
}

function Reader({
  item,
  initial,
  onBack,
  onProgress,
}: {
  item: LibraryItem;
  initial: number;
  onBack: () => void;
  onProgress: (scroll: number, completed: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || initial <= 0) return;
    const max = node.scrollHeight - node.clientHeight;
    if (max > 0) node.scrollTop = (initial / 100) * max;
  }, [initial, item.id]);

  function report(node: HTMLDivElement) {
    const max = node.scrollHeight - node.clientHeight;
    const pct = max <= 0 ? 100 : Math.min(100, Math.max(0, (node.scrollTop / max) * 100));
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => onProgress(Number(pct.toFixed(1)), pct >= 95), 400);
  }

  return (
    <div className="stack">
      <div className="page-head">
        <button className="quiet" type="button" onClick={onBack}>
          رجوع
        </button>
      </div>
      <article className="reader" ref={ref} onScroll={(event) => report(event.currentTarget as HTMLDivElement)}>
        <h2>{item.title}</h2>
        {item.sections.map((section) => (
          <section key={section.heading}>
            <h3>{section.heading}</h3>
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}

function NotesDrawer({
  notes,
  currentId,
  onClose,
  onChange,
}: {
  notes: Note[];
  currentId: string | null;
  onClose: () => void;
  onChange: (notes: Note[]) => void;
}) {
  const [body, setBody] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  async function save() {
    const res = await fetch("/api/library-notes", {
      method: editing ? "PUT" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(editing ? { id: editing, body } : { item_id: currentId, body }),
    });
    const data = await res.json();
    if (!res.ok) return;
    onChange(data.notes);
    setBody("");
    setEditing(null);
  }

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="ملاحظاتي">
        <div className="drawer-head">
          <h2>ملاحظاتي</h2>
          <button className="quiet" type="button" onClick={onClose}>
            إغلاق
          </button>
        </div>
        <label>
          {currentId ? "ملاحظة على المادة المفتوحة" : "ملاحظة عامة"}
          <textarea value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <button className="primary" type="button" onClick={() => void save()}>
          {editing ? "حفظ التعديل" : "حفظ الملاحظة"}
        </button>
        <div className="stack" style={{ marginTop: 14 }}>
          {notes.length === 0 && <p className="hint">لا توجد ملاحظات محفوظة.</p>}
          {notes.map((note) => (
            <div className="surface" key={note.id}>
              <p className="hint">{note.item_id ? findLibraryItem(note.item_id)?.title ?? note.item_id : "عامة"}</p>
              <p className="small">{note.body}</p>
              <div className="actions">
                <button
                  className="quiet"
                  type="button"
                  onClick={() => {
                    setEditing(note.id);
                    setBody(note.body);
                  }}
                >
                  تعديل
                </button>
                <button
                  className="quiet"
                  type="button"
                  onClick={() =>
                    void fetch(`/api/library-notes?id=${note.id}`, { method: "DELETE" })
                      .then((res) => res.json())
                      .then((data) => onChange(data.notes))
                  }
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}

function Blueprint({ stocks }: { stocks: Stock[] }) {
  const [status, setStatus] = useState<"single" | "married">("single");
  const [salary, setSalary] = useState("20000");
  const [expenses, setExpenses] = useState("12000");
  const [goldShare, setGoldShare] = useState("30");
  const [asoShare, setAsoShare] = useState("40");
  const [devShare, setDevShare] = useState("10");
  const [saved, setSaved] = useState("0");

  const picks = stocks.filter((stock) => stock.retirement_dividend_pick && stock.financials.dividend_yield_pct != null);
  const avgYield = picks.length
    ? picks.reduce((sum, stock) => sum + (stock.financials.dividend_yield_pct ?? 0), 0) / picks.length
    : null;

  const salaryValue = parsePositive(salary) ?? 0;
  const expenseValue = parsePositive(expenses) ?? 0;
  const surplus = salaryValue - expenseValue;
  const emergency = expenseValue * 6;
  const savedValue = parsePositive(saved) ?? 0;
  const gap = Math.max(0, emergency - savedValue);
  const goldPct = parsePositive(goldShare) ?? 0;
  const asoPct = parsePositive(asoShare) ?? 0;
  const devPct = parsePositive(devShare) ?? 0;
  const investPct = Math.max(0, 100 - goldPct - asoPct - devPct);
  const monthlyInvest = Math.max(0, surplus);
  const annualNeed = expenseValue * 12;
  const capital = avgYield && avgYield > 0 ? annualNeed / (avgYield / 100) : null;
  const monthsToFund = monthlyInvest > 0 ? gap / monthlyInvest : null;

  const equations = useMemo(
    () => [
      ["الفائض الشهري", "الدخل − المصروف", formatEgp(surplus)],
      ["صندوق الطوارئ", "المصروف الشهري × 6", formatEgp(emergency)],
      ["المتبقي لبناء الصندوق", "الهدف − المدخر الحالي", formatEgp(gap)],
      ["الدخل السنوي المطلوب", "المصروف الشهري × 12", formatEgp(annualNeed)],
      ["رأس المال التقريبي", "الدخل السنوي ÷ عائد التوزيعات المرجح", capital == null ? "غير متاح" : formatEgp(capital)],
    ],
    [surplus, emergency, gap, annualNeed, capital],
  );

  return (
    <div className="stack">
      <div className="segment">
        <button className={status === "single" ? "on" : ""} type="button" onClick={() => setStatus("single")}>
          أعزب
        </button>
        <button className={status === "married" ? "on" : ""} type="button" onClick={() => setStatus("married")}>
          متزوج
        </button>
      </div>
      <p className="hint">
        {status === "single"
          ? "أدخل راتبك ومصروفك. صندوق الطوارئ ستة أشهر من مصروفك أنت."
          : "أدخل دخل البيت ومصروفه معًا. صندوق الطوارئ ستة أشهر من مصروف الأسرة، لا من مصروف فرد واحد."}
      </p>
      <div className="form-grid">
        <label>
          الدخل الشهري
          <input value={salary} onChange={(e) => setSalary(e.target.value)} inputMode="decimal" />
        </label>
        <label>
          المصروف الشهري
          <input value={expenses} onChange={(e) => setExpenses(e.target.value)} inputMode="decimal" />
        </label>
        <label>
          المدخر الحالي للطوارئ
          <input value={saved} onChange={(e) => setSaved(e.target.value)} inputMode="decimal" />
        </label>
      </div>
      <div className="form-grid">
        <label>
          AZ-Gold ٪ من الفائض
          <input value={goldShare} onChange={(e) => setGoldShare(e.target.value)} inputMode="decimal" />
        </label>
        <label>
          ASO ٪ من الفائض
          <input value={asoShare} onChange={(e) => setAsoShare(e.target.value)} inputMode="decimal" />
        </label>
        <label>
          تطوير ذاتي ٪ من الفائض
          <input value={devShare} onChange={(e) => setDevShare(e.target.value)} inputMode="decimal" />
        </label>
      </div>
      <p className="hint">النسب قابلة للتعديل. المتبقي بعد الذهب والصندوق والتطوير يذهب لبناء محفظة الأسهم: {formatPct(investPct, 0)}.</p>
      <div className="summary-strip">
        <span>AZ-Gold<strong>{formatEgp(monthlyInvest * (goldPct / 100))}</strong></span>
        <span>ASO<strong>{formatEgp(monthlyInvest * (asoPct / 100))}</strong></span>
        <span>تطوير<strong>{formatEgp(monthlyInvest * (devPct / 100))}</strong></span>
        <span>أسهم<strong>{formatEgp(monthlyInvest * (investPct / 100))}</strong></span>
      </div>
      <p className="hint">
        أشهر تقريبية لإكمال الطوارئ إذا خُصص الفائض كله لها: {monthsToFund == null ? "غير متاح" : formatNumber(monthsToFund, 1)}.
        عائد التوزيعات المستخدم في رأس المال هو متوسط المختارات الموثقة: {avgYield == null ? "غير متاح" : formatPct(avgYield)}.
      </p>

      <h2 className="step-title">المعادلات الخمس</h2>
      {equations.map(([name, formula, value]) => (
        <div className="result-row" key={name}>
          <span>
            {name}
            <small className="hint"> · {formula}</small>
          </span>
          <strong>{value}</strong>
        </div>
      ))}

      <h2 className="step-title">المراحل الثلاث</h2>
      <div className="result-row"><span>1 · غطاء ستة أشهر</span><strong>{formatEgp(emergency)}</strong></div>
      <div className="result-row"><span>2 · بناء أصول حلال من الفائض</span><strong>{formatEgp(monthlyInvest)}</strong></div>
      <div className="result-row"><span>3 · دخل توزيعات يغطي المصروف</span><strong>{capital == null ? "غير متاح" : formatEgp(capital)}</strong></div>

      <h2 className="step-title">أعزب ومتزوج</h2>
      <div className="table-shell" style={{ maxHeight: "none" }}>
        <table>
          <thead>
            <tr>
              <th>البند</th>
              <th>أعزب</th>
              <th>متزوج</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>أساس المصروف</td><td>مصروف فرد</td><td>مصروف الأسرة</td></tr>
            <tr><td>صندوق الطوارئ</td><td>6 × مصروف الفرد</td><td>6 × مصروف الأسرة</td></tr>
            <tr><td>الدخل المدخل</td><td>راتب واحد غالبًا</td><td>دخل البيت كاملًا</td></tr>
            <tr><td>إعادة التقسيم</td><td>عند تغير الراتب</td><td>عند الزواج أو المولود أو تغير دخل أحد الطرفين</td></tr>
          </tbody>
        </table>
      </div>

      <h2 className="step-title">القواعد الذهبية العشر</h2>
      <ol className="rules">
        {RULES.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ol>
    </div>
  );
}
