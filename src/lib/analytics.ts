import { createHash, randomBytes } from "node:crypto";
import { resolveProviders } from "@/lib/analytics-providers";
import { sql } from "@/lib/db";

export const EVENT_NAMES = [
  "disclaimer_accepted",
  "challenge_attempt", "lesson_open", "lesson_interact", "lesson_complete", "journey_return",
  "path_step",
  "path_completed",
  "screener_filter",
  "paper_trade",
  "zakat_calculated",
  "purification_calculated",
  "glossary_search",
  "library_opened",
  "chart_pro_opened",
  "chart_png_export",
] as const;

export type EventName = (typeof EVENT_NAMES)[number];

export type AnalyticsFilters = {
  from: Date;
  to: Date;
  path?: string;
  country?: string;
  device?: string;
  referrer?: string;
};

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|pingdom|lighthouse|headless/i;

export function analyticsEnabled(host?: string): boolean {
  return resolveProviders(process.env, host).builtin;
}

export function isBot(ua: string): boolean {
  return !ua || BOT.test(ua);
}

export function privacyOptOut(request: Request): boolean {
  if (!resolveProviders(process.env, request.headers.get("host") ?? undefined).respectDnt) return false;
  return request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1";
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (
    forwarded ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "local"
  );
}

export function countryFrom(request: Request): string | null {
  const raw =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    request.headers.get("x-country-code") ||
    request.headers.get("cloudfront-viewer-country") ||
    request.headers.get("x-appengine-country");
  const country = raw?.trim().toUpperCase() ?? "";
  if (!country || country === "XX" || country === "T1") return null;
  return country.slice(0, 8);
}

function cairoDay(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(date);
}

function cairoMidnight(date = new Date()): Date {
  const day = cairoDay(date);
  const utcGuess = new Date(`${day}T00:00:00Z`);
  const zoned = new Date(utcGuess.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
  const utc = new Date(utcGuess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(utcGuess.getTime() + (utc.getTime() - zoned.getTime()));
}

export function clientKey(request: Request): string {
  return createHash("sha256").update(clientIp(request)).digest("hex").slice(0, 16);
}

async function dailySalt(): Promise<string> {
  const day = cairoDay();
  const existing = await sql<{ salt: string }>("select salt from analytics_salts where day = $1::date", [day]);
  if (existing[0]?.salt) return existing[0].salt;
  const salt = randomBytes(24).toString("hex");
  await sql(
    `insert into analytics_salts (day, salt) values ($1::date, $2)
     on conflict (day) do nothing`,
    [day, salt],
  );
  const saved = await sql<{ salt: string }>("select salt from analytics_salts where day = $1::date", [day]);
  return saved[0]?.salt ?? salt;
}

export async function visitorHash(request: Request): Promise<string> {
  const salt = await dailySalt();
  const ua = request.headers.get("user-agent") ?? "";
  return createHash("sha256").update(`${salt}|${clientIp(request)}|${ua}`).digest("hex").slice(0, 32);
}

export function parseDevice(ua: string): { device: string; browser: string; os: string } {
  const device = /ipad|tablet/i.test(ua) ? "لوحي" : /mobi|android|iphone/i.test(ua) ? "هاتف" : "حاسوب";
  const browser = /edg\//i.test(ua)
    ? "Edge"
    : /chrome|crios/i.test(ua)
      ? "Chrome"
      : /firefox|fxios/i.test(ua)
        ? "Firefox"
        : /safari/i.test(ua)
          ? "Safari"
          : "أخرى";
  const os = /android/i.test(ua)
    ? "Android"
    : /iphone|ipad|ios/i.test(ua)
      ? "iOS"
      : /windows/i.test(ua)
        ? "Windows"
        : /mac os|macintosh/i.test(ua)
          ? "macOS"
          : /linux/i.test(ua)
            ? "Linux"
            : "أخرى";
  return { device, browser, os };
}

export function cleanPath(value: unknown): string {
  const path = String(value ?? "/").trim().slice(0, 120);
  if (!path.startsWith("/")) return "/";
  return path.replace(/[^\w\-./]/g, "") || "/";
}

export function cleanText(value: unknown, max = 80): string | null {
  const text = String(value ?? "").trim().slice(0, max);
  return text ? text : null;
}

export async function getSettings(): Promise<{ retentionDays: number; skipOwner: boolean }> {
  const rows = await sql<{ retention_days: number; skip_owner: boolean }>(
    "select retention_days, skip_owner from analytics_settings where id = 1",
  );
  return {
    retentionDays: rows[0]?.retention_days ?? 90,
    skipOwner: rows[0]?.skip_owner ?? true,
  };
}

export async function saveSettings(retentionDays: number, skipOwner: boolean): Promise<void> {
  const days = Math.min(365, Math.max(7, Math.round(retentionDays)));
  await sql(
    `insert into analytics_settings (id, retention_days, skip_owner) values (1, $1, $2)
     on conflict (id) do update set retention_days = excluded.retention_days, skip_owner = excluded.skip_owner`,
    [days, skipOwner],
  );
}

export async function purgeExpired(): Promise<void> {
  const settings = await getSettings();
  await sql(`delete from analytics_hits where occurred_at < now() - ($1::int * interval '1 day')`, [
    settings.retentionDays,
  ]);
  await sql(`delete from analytics_salts where day < (current_date - interval '3 day')`);
}

type HitInput = {
  kind: "pageview" | "event" | "vital" | "heartbeat" | "leave";
  visitorHash: string;
  sessionId: string;
  path: string;
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  country: string | null;
  device: string;
  browser: string;
  os: string;
  screen: string | null;
  language: string | null;
  eventName: string | null;
  eventProps: Record<string, string> | null;
  vitalName: string | null;
  vitalValue: number | null;
  durationMs: number | null;
};

export async function insertHit(hit: HitInput): Promise<void> {
  await sql(
    `insert into analytics_hits (
      kind, visitor_hash, session_id, path, referrer, utm_source, utm_medium, utm_campaign,
      country, device, browser, os, screen, language, event_name, event_props, vital_name, vital_value, duration_ms
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17,$18,$19
    )`,
    [
      hit.kind,
      hit.visitorHash,
      hit.sessionId,
      hit.path,
      hit.referrer,
      hit.utmSource,
      hit.utmMedium,
      hit.utmCampaign,
      hit.country,
      hit.device,
      hit.browser,
      hit.os,
      hit.screen,
      hit.language,
      hit.eventName,
      hit.eventProps ? JSON.stringify(hit.eventProps) : null,
      hit.vitalName,
      hit.vitalValue,
      hit.durationMs,
    ],
  );
}

function whereSql(filters: AnalyticsFilters, startIndex: number): { clause: string; params: unknown[] } {
  const params: unknown[] = [filters.from.toISOString(), filters.to.toISOString()];
  const parts = [`occurred_at >= $${startIndex}::timestamptz`, `occurred_at < $${startIndex + 1}::timestamptz`];
  let index = startIndex + 2;
  if (filters.path) {
    parts.push(`path = $${index}`);
    params.push(filters.path);
    index += 1;
  }
  if (filters.country) {
    parts.push(`country = $${index}`);
    params.push(filters.country);
    index += 1;
  }
  if (filters.device) {
    parts.push(`device = $${index}`);
    params.push(filters.device);
    index += 1;
  }
  if (filters.referrer) {
    parts.push(`referrer = $${index}`);
    params.push(filters.referrer);
  }
  return { clause: parts.join(" and "), params };
}

async function scalar(query: string, params: unknown[]): Promise<number> {
  const rows = await sql<{ n: string | number | null }>(query, params);
  return Number(rows[0]?.n ?? 0);
}

function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index] ?? null;
}

function vitalTone(name: string, value: number | null): "good" | "mid" | "poor" | "none" {
  if (value == null) return "none";
  const limits: Record<string, [number, number]> = {
    LCP: [2500, 4000],
    INP: [200, 500],
    CLS: [0.1, 0.25],
    FCP: [1800, 3000],
    TTFB: [800, 1800],
  };
  const limit = limits[name];
  if (!limit) return "none";
  if (value <= limit[0]) return "good";
  if (value <= limit[1]) return "mid";
  return "poor";
}

function experienceScore(vitals: Record<string, number | null>): number | null {
  const weights: Record<string, number> = { LCP: 30, INP: 30, CLS: 25, FCP: 10, TTFB: 5 };
  const limits: Record<string, [number, number]> = {
    LCP: [2500, 4000],
    INP: [200, 500],
    CLS: [0.1, 0.25],
    FCP: [1800, 3000],
    TTFB: [800, 1800],
  };
  let total = 0;
  let weight = 0;
  for (const [name, value] of Object.entries(vitals)) {
    if (value == null || !limits[name]) continue;
    const [good, poor] = limits[name];
    const part = value <= good ? 100 : value >= poor ? 0 : (100 * (poor - value)) / (poor - good);
    total += part * weights[name];
    weight += weights[name];
  }
  return weight ? Math.round(total / weight) : null;
}

async function summary(filters: AnalyticsFilters) {
  const { clause, params } = whereSql(filters, 1);
  const visitors = await scalar(
    `select count(distinct visitor_hash)::int as n from analytics_hits where kind = 'pageview' and ${clause}`,
    params,
  );
  const pageviews = await scalar(
    `select count(*)::int as n from analytics_hits where kind = 'pageview' and ${clause}`,
    params,
  );
  const sessions = await scalar(
    `select count(distinct session_id)::int as n from analytics_hits where kind = 'pageview' and ${clause}`,
    params,
  );
  const bounced = await scalar(
    `select count(*)::int as n from (
       select session_id from analytics_hits
       where kind = 'pageview' and ${clause}
       group by session_id
       having count(*) = 1
     ) s`,
    params,
  );
  const duration = await scalar(
    `select coalesce(avg(duration_ms), 0) as n from analytics_hits where kind = 'leave' and duration_ms is not null and ${clause}`,
    params,
  );
  return {
    visitors,
    pageviews,
    sessions,
    bounceRate: sessions ? bounced / sessions : 0,
    avgDurationMs: duration,
  };
}

async function breakdown(filters: AnalyticsFilters, column: string, kind = "pageview") {
  const allowed = new Set(["path", "referrer", "country", "device", "browser", "os", "screen", "language", "utm_source", "utm_medium", "utm_campaign"]);
  if (!allowed.has(column)) return [];
  const { clause, params } = whereSql(filters, 1);
  return sql<{ label: string | null; n: number }>(
    `select coalesce(${column}, 'غير متاح') as label, count(*)::int as n
     from analytics_hits
     where kind = '${kind}' and ${clause}
     group by 1
     order by n desc
     limit 12`,
    params,
  );
}

export async function getDashboard(filters: AnalyticsFilters, compare: boolean) {
  const current = await summary(filters);
  const span = filters.to.getTime() - filters.from.getTime();
  const previousFilters = { ...filters, from: new Date(filters.from.getTime() - span), to: filters.from };
  const previous = compare ? await summary(previousFilters) : null;
  const live = await scalar(
    `select count(distinct visitor_hash)::int as n from analytics_hits
     where occurred_at >= now() - interval '5 minutes'`,
    [],
  );
  const { clause, params } = whereSql(filters, 1);
  const spanHours = (filters.to.getTime() - filters.from.getTime()) / 36e5;
  const bucket = spanHours > 48 ? "day" : "hour";
  const bucketFormat = bucket === "day" ? "YYYY-MM-DD" : "YYYY-MM-DD HH24:00";
  const series = await sql<{ bucket: string; visitors: number; pageviews: number }>(
    `select to_char(date_trunc('${bucket}', occurred_at), '${bucketFormat}') as bucket,
            count(distinct visitor_hash)::int as visitors,
            count(*)::int as pageviews
     from analytics_hits
     where kind = 'pageview' and ${clause}
     group by 1
     order by 1`,
    params,
  );
  const entries = await sql<{ label: string; n: number }>(
    `select path as label, count(*)::int as n from (
       select distinct on (session_id) session_id, path
       from analytics_hits
       where kind = 'pageview' and ${clause}
       order by session_id, occurred_at
     ) first_hit
     group by path order by n desc limit 8`,
    params,
  );
  const exits = await sql<{ label: string; n: number }>(
    `select path as label, count(*)::int as n from (
       select distinct on (session_id) session_id, path
       from analytics_hits
       where kind = 'pageview' and ${clause}
       order by session_id, occurred_at desc
     ) last_hit
     group by path order by n desc limit 8`,
    params,
  );
  const events = await sql<{ label: string; n: number }>(
    `select coalesce(event_name, 'غير متاح') as label, count(*)::int as n
     from analytics_hits where kind = 'event' and ${clause}
     group by 1 order by n desc limit 20`,
    params,
  );
  const eventProps = await sql<{ event_name: string; prop: string; n: number }>(
    `select event_name, key || ': ' || value as prop, count(*)::int as n
     from analytics_hits, jsonb_each_text(coalesce(event_props, '{}'::jsonb))
     where kind = 'event' and ${clause}
     group by 1, 2
     order by n desc
     limit 24`,
    params,
  );
  const funnelRows = await sql<{ step: string; n: number }>(
    `select event_props->>'step' as step, count(distinct session_id)::int as n
     from analytics_hits
     where kind = 'event' and event_name = 'path_step' and ${clause}
     group by 1`,
    params,
  );
  const funnel = ["1", "2", "3", "4"].map((step) => ({
    step,
    n: Number(funnelRows.find((row) => row.step === step)?.n ?? 0),
  }));
  const returning = await scalar(
    `select count(*)::int as n from (
       select visitor_hash from analytics_hits
       where kind = 'pageview' and ${clause}
       group by visitor_hash
       having count(distinct date_trunc('day', occurred_at)) > 1
     ) r`,
    params,
  );
  const vitalRows = await sql<{ vital_name: string; vital_value: number; device: string; path: string }>(
    `select vital_name, vital_value, device, path from analytics_hits
     where kind = 'vital' and vital_name is not null and vital_value is not null and ${clause}`,
    params,
  );
  const vitalNames = ["LCP", "INP", "CLS", "FCP", "TTFB"];
  const vitals = vitalNames.map((name) => {
    const values = vitalRows.filter((row) => row.vital_name === name).map((row) => Number(row.vital_value));
    const p75 = percentile(values, 75);
    return { name, p75, samples: values.length, tone: vitalTone(name, p75) };
  });
  const vitalsByDevice = ["هاتف", "حاسوب", "لوحي"].map((device) => ({
    device,
    vitals: vitalNames.map((name) => {
      const values = vitalRows
        .filter((row) => row.vital_name === name && row.device === device)
        .map((row) => Number(row.vital_value));
      const p75 = percentile(values, 75);
      return { name, p75, tone: vitalTone(name, p75) };
    }),
  }));
  const pageCounts = new Map<string, number>();
  for (const row of vitalRows) pageCounts.set(row.path, (pageCounts.get(row.path) ?? 0) + 1);
  const vitalsByPage = [...pageCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([path, samples]) => ({
      path,
      samples,
      vitals: vitalNames.map((name) => {
        const values = vitalRows
          .filter((row) => row.vital_name === name && row.path === path)
          .map((row) => Number(row.vital_value));
        const p75 = percentile(values, 75);
        return { name, p75, tone: vitalTone(name, p75) };
      }),
    }));
  const rangeOnly = { from: filters.from, to: filters.to };
  const p75map = Object.fromEntries(vitals.map((item) => [item.name, item.p75]));
  return {
    current,
    previous,
    live,
    series,
    pages: await breakdown(filters, "path"),
    referrers: await breakdown(filters, "referrer"),
    countries: await breakdown(filters, "country"),
    devices: await breakdown(filters, "device"),
    browsers: await breakdown(filters, "browser"),
    systems: await breakdown(filters, "os"),
    screens: await breakdown(filters, "screen"),
    languages: await breakdown(filters, "language"),
    utmSources: await breakdown(filters, "utm_source"),
    utmMediums: await breakdown(filters, "utm_medium"),
    utmCampaigns: await breakdown(filters, "utm_campaign"),
    entries,
    exits,
    events,
    eventProps,
    funnel,
    returning,
    retentionRate: current.visitors ? returning / current.visitors : 0,
    vitals,
    vitalsByDevice,
    vitalsByPage,
    experienceScore: experienceScore(p75map),
    geoAvailable: (await breakdown(rangeOnly, "country")).some((row) => row.label && row.label !== "غير متاح"),
    choices: {
      pages: await breakdown(rangeOnly, "path"),
      countries: await breakdown(rangeOnly, "country"),
      devices: await breakdown(rangeOnly, "device"),
      referrers: await breakdown(rangeOnly, "referrer"),
    },
    settings: await getSettings(),
  };
}

export async function exportRows(filters: AnalyticsFilters) {
  const { clause, params } = whereSql(filters, 1);
  return sql<Record<string, unknown>>(
    `select occurred_at, kind, path, referrer, country, device, browser, os, screen, language,
            utm_source, utm_medium, utm_campaign, event_name, vital_name, vital_value, duration_ms
     from analytics_hits
     where ${clause}
     order by occurred_at
     limit 20000`,
    params,
  );
}

export function parseRange(url: URL): { filters: AnalyticsFilters; compare: boolean } {
  const range = url.searchParams.get("range") || "7d";
  const to = url.searchParams.get("to") ? new Date(url.searchParams.get("to") as string) : new Date();
  let from = new Date(to.getTime() - 7 * 24 * 60 * 60 * 1000);
  if (range === "today") {
    from = cairoMidnight(to);
  } else if (range === "24h") from = new Date(to.getTime() - 24 * 60 * 60 * 1000);
  else if (range === "30d") from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  else if (range === "90d") from = new Date(to.getTime() - 90 * 24 * 60 * 60 * 1000);
  else if (range === "custom" && url.searchParams.get("from")) from = new Date(url.searchParams.get("from") as string);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from >= to) {
    from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  }
  return {
    compare: url.searchParams.get("compare") === "1",
    filters: {
      from,
      to: Number.isNaN(to.getTime()) ? new Date() : to,
      path: cleanText(url.searchParams.get("path"), 120) ?? undefined,
      country: cleanText(url.searchParams.get("country"), 8) ?? undefined,
      device: cleanText(url.searchParams.get("device"), 20) ?? undefined,
      referrer: cleanText(url.searchParams.get("referrer"), 80) ?? undefined,
    },
  };
}
