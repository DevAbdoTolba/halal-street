"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = { label: string; n: number };
type Vital = { name: string; p75: number | null; samples?: number; tone: string };
type Dashboard = {
  current: { visitors: number; pageviews: number; sessions: number; bounceRate: number; avgDurationMs: number };
  previous: { visitors: number; pageviews: number; sessions: number; bounceRate: number; avgDurationMs: number } | null;
  live: number;
  series: Array<{ bucket: string; visitors: number; pageviews: number }>;
  pages: Row[];
  referrers: Row[];
  countries: Row[];
  devices: Row[];
  browsers: Row[];
  systems: Row[];
  screens: Row[];
  languages: Row[];
  utmSources: Row[];
  utmMediums: Row[];
  utmCampaigns: Row[];
  entries: Row[];
  exits: Row[];
  events: Row[];
  eventProps: Array<{ event_name: string; prop: string; n: number }>;
  funnel: Array<{ step: string; n: number }>;
  returning: number;
  retentionRate: number;
  vitals: Vital[];
  vitalsByDevice: Array<{ device: string; vitals: Vital[] }>;
  vitalsByPage: Array<{ path: string; samples: number; vitals: Vital[] }>;
  experienceScore: number | null;
  geoAvailable: boolean;
  choices: { pages: Row[]; countries: Row[]; devices: Row[]; referrers: Row[] };
  settings: { retentionDays: number; skipOwner: boolean };
  providers?: {
    active: string[];
    warnings: string[];
    respectDnt: boolean;
    disableInDev: boolean;
    blockedByDev: boolean;
  };
};

const EVENT_LABELS: Record<string, string> = {
  disclaimer_accepted: "قبول إخلاء المسؤولية",
  challenge_attempt: "محاولة تحدّي", lesson_open: "بدء تجربة", lesson_interact: "تفاعل مع تجربة", lesson_complete: "إكمال تجربة", journey_return: "رجوع للدفتر",
  path_step: "مرحلة المسار",
  path_completed: "إكمال المسار",
  screener_filter: "فلتر الأسهم",
  paper_trade: "صفقة تدريبية",
  zakat_calculated: "حساب الزكاة",
  purification_calculated: "حساب التطهير",
  glossary_search: "بحث القاموس",
  library_opened: "فتح مقال",
  chart_pro_opened: "وضع الرسم المتقدم",
  chart_png_export: "تصدير الرسم",
};

const RANGES = [
  ["today", "اليوم"],
  ["24h", "24 ساعة"],
  ["7d", "7 أيام"],
  ["30d", "30 يوم"],
  ["90d", "90 يوم"],
] as const;

function num(value: number, digits = 0) {
  return new Intl.NumberFormat("ar-EG", { maximumFractionDigits: digits }).format(value);
}

function warningText(warning: string) {
  if (warning.includes("Unknown analytics provider")) return warning.replace("Unknown analytics provider", "مزوّد غير معروف").replace("was ignored.", "وتُجوهل.");
  if (warning.includes("Clarity project id is invalid")) return "معرّف Clarity غير صالح وتُجوهل.";
  if (warning.includes("Umami website id is invalid")) return "معرّف Umami غير صالح وتُجوهل.";
  if (warning.includes("Umami script URL")) return "رابط سكربت Umami يجب أن يكون https وتُجوهل.";
  if (warning.includes("Plausible domain is invalid")) return "نطاق Plausible غير صالح وتُجوهل.";
  if (warning.includes("Plausible script URL")) return "رابط سكربت Plausible يجب أن يكون https وتُجوهل.";
  if (warning.includes("Clarity was listed")) return "Clarity مذكور في القائمة لكن معرّف المشروع ناقص أو غير صالح، لذلك تُخطي.";
  if (warning.includes("not Vercel")) return "Vercel مذكور لكن هذا المضيف ليس Vercel، لذلك لم يُحمَّل.";
  if (warning.includes("Umami was listed")) return "Umami مذكور لكن معرّف الموقع أو رابط السكربت ناقص، لذلك تُخطي.";
  if (warning.includes("Plausible was listed")) return "Plausible مذكور لكن النطاق ناقص، لذلك تُخطي.";
  if (warning.includes("includes none")) return "القائمة تتضمن none، لذلك كل المزوّدين متوقفون.";
  return warning;
}

function delta(current: number, previous: number | undefined) {
  if (previous == null) return "";
  if (previous === 0) return current ? "جديد" : "";
  const pct = ((current - previous) / previous) * 100;
  return `${pct > 0 ? "+" : ""}${num(pct, 1)}٪`;
}

function List({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <section className="analytics-card">
      <h2>{title}</h2>
      {rows.length === 0 ? <p className="hint">لا توجد بيانات في هذه الفترة.</p> : null}
      <ul>
        {rows.map((row) => (
          <li key={`${title}-${row.label}`}>
            <span>{row.label || "غير متاح"}</span>
            <strong>{num(row.n)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AnalyticsDashboard() {
  const [range, setRange] = useState("7d");
  const [compare, setCompare] = useState(true);
  const [path, setPath] = useState("");
  const [country, setCountry] = useState("");
  const [device, setDevice] = useState("");
  const [referrer, setReferrer] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [retention, setRetention] = useState(90);
  const [skipOwner, setSkipOwner] = useState(true);
  const [saved, setSaved] = useState("");
  const [login, setLogin] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const query = useMemo(() => {
    const params = new URLSearchParams({ range, compare: compare ? "1" : "0" });
    if (path) params.set("path", path);
    if (country) params.set("country", country);
    if (device) params.set("device", device);
    if (referrer) params.set("referrer", referrer);
    if (range === "custom" && from && to) {
      params.set("from", new Date(from).toISOString());
      params.set("to", new Date(to).toISOString());
    }
    return params.toString();
  }, [range, compare, path, country, device, referrer, from, to]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const session = await fetch("/api/owner/session");
      const status = (await session.json().catch(() => ({}))) as { owner?: boolean; login?: boolean };
      if (cancelled) return;
      if (!status.owner) {
        setData(null);
        setLogin(Boolean(status.login));
        setError("هذه الصفحة لصاحب الدفتر فقط.");
        return;
      }
      const res = await fetch(`/api/analytics/dashboard?${query}`);
      const body = await res.json().catch(() => ({}));
      if (cancelled) return;
      if (!res.ok) {
        setData(null);
        setLogin(Boolean(body.login));
        setError(body.error || "لوحة الإحصائيات لصاحب الدفتر فقط.");
        return;
      }
      setError("");
      setData(body as Dashboard);
      setRetention(body.settings?.retentionDays ?? 90);
      setSkipOwner(body.settings?.skipOwner !== false);
    }
    void load();
    const timer = window.setInterval(() => void load(), 30000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [query]);

  async function saveSettings() {
    const res = await fetch("/api/analytics/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ retentionDays: retention, skipOwner }),
    });
    setSaved(res.ok ? "تم الحفظ" : "تعذر الحفظ");
  }

  async function signIn() {
    setLoginError("");
    const res = await fetch("/api/owner/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setLoginError(body.error || "تعذر الدخول.");
      return;
    }
    window.location.reload();
  }

  if (error) {
    return (
      <main className="analytics-page">
        <header className="analytics-head">
          <div>
            <p className="eyebrow">دفتر</p>
            <h1>الإحصائيات</h1>
          </div>
        </header>
        <section className="analytics-card analytics-settings">
          <p className="error">{error}</p>
          <p className="hint">هذه اللوحة تظهر لصاحب الدفتر فقط، بنفس تحقق تحديث الأسعار.</p>
          {login && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void signIn();
              }}
            >
              <input type="text" name="username" autoComplete="username" value="owner" readOnly hidden />
              <label>
                رمز المالك
                <input
                  type="password"
                  name="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                />
              </label>
              <button className="primary" type="submit">
                دخول
              </button>
              {loginError ? <p className="error">{loginError}</p> : null}
            </form>
          )}
          <Link href="/">العودة إلى الدفتر</Link>
        </section>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="analytics-page">
        <p className="muted">جاري تحميل الإحصائيات...</p>
      </main>
    );
  }

  const cards = [
    ["زوار", data.current.visitors, data.previous?.visitors],
    ["مشاهدات", data.current.pageviews, data.previous?.pageviews],
    ["جلسات", data.current.sessions, data.previous?.sessions],
    ["الآن · آخر 5 دقائق", data.live, undefined],
  ] as const;

  return (
    <main className="analytics-page">
      <header className="analytics-head">
        <div>
          <p className="eyebrow">دفتر</p>
          <h1>الإحصائيات</h1>
        </div>
        <div className="analytics-filters">
          <button
            className="quiet"
            type="button"
            onClick={() => {
              void fetch("/api/owner/session", { method: "DELETE" }).then(() => {
                window.location.href = "/";
              });
            }}
          >
            خروج
          </button>
          <Link href="/">العودة إلى الدفتر</Link>
        </div>
      </header>

      <div className="analytics-filters">
        {RANGES.map(([id, label]) => (
          <button key={id} className={range === id ? "on" : ""} type="button" onClick={() => setRange(id)}>
            {label}
          </button>
        ))}
        <button className={range === "custom" ? "on" : ""} type="button" onClick={() => setRange("custom")}>
          فترة
        </button>
        <label>
          <input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)} />
          قارن بالفترة السابقة
        </label>
      </div>
      {range === "custom" && (
        <div className="analytics-filters">
          <input type="datetime-local" value={from} onChange={(event) => setFrom(event.target.value)} />
          <input type="datetime-local" value={to} onChange={(event) => setTo(event.target.value)} />
        </div>
      )}
      <div className="analytics-filters">
        <select value={path} onChange={(event) => setPath(event.target.value)}>
          <option value="">كل الصفحات</option>
          {(data.choices?.pages ?? data.pages).map((row) => (
            <option key={row.label}>{row.label}</option>
          ))}
        </select>
        <select value={country} onChange={(event) => setCountry(event.target.value)}>
          <option value="">كل الدول</option>
          {(data.choices?.countries ?? data.countries).map((row) => (
            <option key={row.label}>{row.label}</option>
          ))}
        </select>
        <select value={device} onChange={(event) => setDevice(event.target.value)}>
          <option value="">كل الأجهزة</option>
          {(data.choices?.devices ?? data.devices).map((row) => (
            <option key={row.label}>{row.label}</option>
          ))}
        </select>
        <select value={referrer} onChange={(event) => setReferrer(event.target.value)}>
          <option value="">كل المصادر</option>
          {(data.choices?.referrers ?? data.referrers).map((row) => (
            <option key={row.label}>{row.label}</option>
          ))}
        </select>
        <a className="quiet" href={`/api/analytics/export?${query}`}>
          تصدير CSV
        </a>
      </div>

      <div className="analytics-metrics">
        {cards.map(([label, value, previous]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{num(value)}</strong>
            <small>{delta(value, previous)}</small>
          </article>
        ))}
        <article>
          <span>ارتداد</span>
          <strong>{num(data.current.bounceRate * 100, 1)}٪</strong>
          <small>{data.previous ? delta(data.current.bounceRate, data.previous.bounceRate) : ""}</small>
        </article>
        <article>
          <span>متوسط الجلسة</span>
          <strong>{num(data.current.avgDurationMs / 1000, 0)} ث</strong>
          <small>{data.previous ? delta(data.current.avgDurationMs, data.previous.avgDurationMs) : ""}</small>
        </article>
      </div>

      <section className="analytics-card analytics-chart">
        <h2>الحركة</h2>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={data.series}>
            <CartesianGrid stroke="var(--line)" />
            <XAxis dataKey="bucket" hide />
            <YAxis allowDecimals={false} width={36} />
            <Tooltip />
            <Line type="monotone" dataKey="visitors" stroke="#059669" dot={false} name="زوار" />
            <Line type="monotone" dataKey="pageviews" stroke="#0f172a" dot={false} name="مشاهدات" />
          </LineChart>
        </ResponsiveContainer>
      </section>

      <section className="analytics-card">
        <h2>سرعة التجربة</h2>
        <p className="analytics-score">
          {data.experienceScore == null ? "غير متاح" : num(data.experienceScore)}
          <small>درجة التجربة من قياسات الزوار</small>
        </p>
        <div className="analytics-vitals">
          {data.vitals.map((vital) => (
            <article key={vital.name} className={`vital ${vital.tone}`}>
              <span>{vital.name}</span>
              <strong>{vital.p75 == null ? "غير متاح" : vital.name === "CLS" ? num(vital.p75, 3) : `${num(vital.p75, 0)}`}</strong>
              <small>{vital.samples ?? 0} قياس</small>
            </article>
          ))}
        </div>
        <div className="analytics-grid">
          {data.vitalsByDevice.map((group) => (
            <p className="hint" key={group.device}>
              {group.device}: {group.vitals.map((vital) => `${vital.name} ${vital.p75 == null ? "غير متاح" : num(vital.p75, vital.name === "CLS" ? 3 : 0)}`).join(" · ")}
            </p>
          ))}
        </div>
        {(data.vitalsByPage ?? []).map((group) => (
          <p className="hint" key={group.path}>
            {group.path}: {group.vitals.map((vital) => `${vital.name} ${vital.p75 == null ? "غير متاح" : num(vital.p75, vital.name === "CLS" ? 3 : 0)}`).join(" · ")}
          </p>
        ))}
      </section>

      <section className="analytics-card">
        <h2>قمع المسار</h2>
        <div className="analytics-funnel">
          {data.funnel.map((step, index) => {
            const previous = index === 0 ? step.n : data.funnel[index - 1]?.n ?? 0;
            const drop = previous ? Math.round((1 - step.n / previous) * 100) : 0;
            return (
              <div key={step.step}>
                <span>المرحلة {step.step}</span>
                <i style={{ width: `${data.funnel[0]?.n ? (step.n / data.funnel[0].n) * 100 : 0}%` }} />
                <strong>{num(step.n)}</strong>
                {index > 0 ? <small className="hint">انخفاض {num(drop)}٪</small> : null}
              </div>
            );
          })}
        </div>
        <p className="hint">
          زوار عادوا في يوم آخر: {num(data.returning)} · نسبة العودة {num(data.retentionRate * 100, 1)}٪
        </p>
      </section>

      <div className="analytics-grid">
        <List title="الصفحات" rows={data.pages} />
        <List title="صفحات الدخول" rows={data.entries} />
        <List title="صفحات الخروج" rows={data.exits} />
        <List title="المصادر" rows={data.referrers} />
        <List title="الدول" rows={data.countries} />
        <List title="الأجهزة" rows={data.devices} />
        <List title="المتصفحات" rows={data.browsers} />
        <List title="الأنظمة" rows={data.systems} />
        <List title="الشاشات" rows={data.screens} />
        <List title="اللغة" rows={data.languages} />
        <List title="UTM المصدر" rows={data.utmSources} />
        <List title="UTM الوسيط" rows={data.utmMediums} />
        <List title="UTM الحملة" rows={data.utmCampaigns} />
        <List title="الأحداث" rows={data.events.map((row) => ({ ...row, label: EVENT_LABELS[row.label] ?? row.label }))} />
      </div>

      <section className="analytics-card">
        <h2>تفاصيل الأحداث</h2>
        {data.eventProps.length === 0 ? <p className="hint">لا توجد خصائص أحداث في هذه الفترة.</p> : null}
        <ul>
          {data.eventProps.map((row) => (
            <li key={`${row.event_name}-${row.prop}`}>
              <span>
                {EVENT_LABELS[row.event_name] ?? row.event_name} · {row.prop}
              </span>
              <strong>{num(row.n)}</strong>
            </li>
          ))}
        </ul>
      </section>

      <section className="analytics-card">
        <h2>المزوّدون</h2>
        <p className="hint">
          النشط: {data.providers?.active?.length ? data.providers.active.join("، ") : "لا يوجد"}
        </p>
        <p className="hint">
          احترام عدم التتبع: {data.providers?.respectDnt === false ? "متوقف" : "مفعّل"}
          {" · "}
          إيقاف التطوير: {data.providers?.disableInDev === false ? "متوقف" : "مفعّل"}
        </p>
        {data.providers?.blockedByDev ? <p className="hint">الجمع متوقف على هذا المضيف لأن وضع التطوير أو المعاينة مفعّل.</p> : null}
        {(data.providers?.warnings ?? []).length === 0 ? <p className="hint">لا توجد تحذيرات إعداد.</p> : null}
        {(data.providers?.warnings ?? []).map((warning) => (
          <p className="hint" key={warning}>
            {warningText(warning)}
          </p>
        ))}
      </section>

      <section className="analytics-card analytics-settings">
        <h2>الإعدادات</h2>
        <label>
          الاحتفاظ بالأيام
          <input type="number" min={7} max={365} value={retention} onChange={(event) => setRetention(Number(event.target.value))} />
        </label>
        <label>
          <input type="checkbox" checked={skipOwner} onChange={(event) => setSkipOwner(event.target.checked)} />
          تجاهل زيارات صاحب الدفتر
        </label>
        <button className="primary" type="button" onClick={() => void saveSettings()}>
          حفظ
        </button>
        {saved ? <p className="hint">{saved}</p> : null}
        {!data.geoAvailable && <p className="hint">الدولة تظهر غير متاح لأن الاستضافة الحالية لا ترسل موقع الزائر.</p>}
      </section>
    </main>
  );
}
