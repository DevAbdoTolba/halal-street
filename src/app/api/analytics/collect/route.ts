import {
  EVENT_NAMES,
  analyticsEnabled,
  cleanPath,
  cleanText,
  clientKey,
  countryFrom,
  getSettings,
  insertHit,
  isBot,
  parseDevice,
  privacyOptOut,
  purgeExpired,
  visitorHash,
} from "@/lib/analytics";
import { isRequestOwner } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const hits = globalThis as unknown as { analyticsHits?: Map<string, number[]> };

function allow(key: string): boolean {
  const now = Date.now();
  const store = hits.analyticsHits ?? new Map<string, number[]>();
  const recent = (store.get(key) ?? []).filter((stamp) => now - stamp < 60_000);
  const globalRecent = (store.get("*") ?? []).filter((stamp) => now - stamp < 60_000);
  if (recent.length >= 90 || globalRecent.length >= 4000) {
    store.set(key, recent);
    store.set("*", globalRecent);
    hits.analyticsHits = store;
    return false;
  }
  recent.push(now);
  globalRecent.push(now);
  store.set(key, recent);
  store.set("*", globalRecent);
  hits.analyticsHits = store;
  return true;
}

const VITALS = new Set(["LCP", "INP", "CLS", "FCP", "TTFB"]);
const KINDS = new Set(["pageview", "event", "vital", "heartbeat", "leave"]);

export async function POST(request: Request) {
  if (!analyticsEnabled(request.headers.get("host") ?? undefined)) return new Response(null, { status: 204 });
  if (!allow(clientKey(request))) return new Response(null, { status: 204 });
  if (privacyOptOut(request)) return new Response(null, { status: 204 });
  const ua = request.headers.get("user-agent") ?? "";
  if (isBot(ua)) return new Response(null, { status: 204 });

  try {
    const raw = await request.text();
    if (raw.length > 4000) return new Response(null, { status: 204 });
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return new Response(null, { status: 204 });
    }
    if (body.dnt === true && privacyOptOut(request)) return new Response(null, { status: 204 });

    const settings = await getSettings();
    if (settings.skipOwner) {
      if (await isRequestOwner(request)) return new Response(null, { status: 204 });
    }

    const kind = String(body.kind ?? "");
    if (!KINDS.has(kind)) return new Response(null, { status: 204 });
    const sessionId = cleanText(body.sessionId, 64);
    if (!sessionId || !/^[a-zA-Z0-9-]+$/.test(sessionId)) return new Response(null, { status: 204 });

    const eventName = cleanText(body.eventName, 40);
    if (kind === "event" && (!eventName || !EVENT_NAMES.includes(eventName as (typeof EVENT_NAMES)[number]))) {
      return new Response(null, { status: 204 });
    }
    const vitalName = cleanText(body.vitalName, 8);
    const vitalValue = typeof body.vitalValue === "number" && Number.isFinite(body.vitalValue) ? body.vitalValue : null;
    if (kind === "vital" && (!vitalName || !VITALS.has(vitalName) || vitalValue == null || vitalValue < 0 || vitalValue > 120000)) {
      return new Response(null, { status: 204 });
    }

    const props: Record<string, string> = {};
    if (body.props && typeof body.props === "object" && !Array.isArray(body.props)) {
      for (const [key, value] of Object.entries(body.props as Record<string, unknown>).slice(0, 8)) {
        const cleanKey = key.replace(/[^\w-]/g, "").slice(0, 24);
        const cleanValue = cleanText(value, 40);
        if (cleanKey && cleanValue) props[cleanKey] = cleanValue;
      }
    }

    const parsed = parseDevice(ua);
    const duration = typeof body.durationMs === "number" && Number.isFinite(body.durationMs) ? Math.max(0, Math.min(body.durationMs, 6 * 60 * 60 * 1000)) : null;
    await insertHit({
      kind: kind as "pageview" | "event" | "vital" | "heartbeat" | "leave",
      visitorHash: await visitorHash(request),
      sessionId,
      path: cleanPath(body.path),
      referrer: cleanText(body.referrer, 120),
      utmSource: cleanText(body.utmSource, 40),
      utmMedium: cleanText(body.utmMedium, 40),
      utmCampaign: cleanText(body.utmCampaign, 40),
      country: countryFrom(request),
      device: parsed.device,
      browser: parsed.browser,
      os: parsed.os,
      screen: cleanText(body.screen, 20),
      language: cleanText(body.language, 16),
      eventName: kind === "event" ? eventName : null,
      eventProps: kind === "event" ? props : null,
      vitalName: kind === "vital" ? vitalName : null,
      vitalValue: kind === "vital" ? vitalValue : null,
      durationMs: kind === "leave" ? duration : null,
    });

    if (Math.random() < 0.02) await purgeExpired().catch(() => undefined);
  } catch {
    // Collection must never break the site.
  }
  return new Response(null, { status: 204 });
}
