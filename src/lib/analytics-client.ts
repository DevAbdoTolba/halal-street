type Props = Record<string, string | number | boolean | null | undefined>;

export type ClientAnalyticsConfig = {
  builtin: boolean;
  clarityId: string | null;
  umamiId: string | null;
  umamiScript: string | null;
  plausibleDomain: string | null;
  plausibleScript: string | null;
  vercel: boolean;
  respectDnt: boolean;
  blocked: boolean;
};

declare global {
  interface Window {
    clarity?: (...args: unknown[]) => void;
    umami?: { track: (name: string, props?: Record<string, string>) => void };
    plausible?: (name: string, options?: { props?: Record<string, string> }) => void;
    daftarTrack?: (name: string, props?: Props) => void;
    __daftarPath?: string;
    __daftarAnalytics?: ClientAnalyticsConfig;
  }
}

const SESSION_KEY = "daftar-analytics-session";
const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|pingdom|lighthouse|headless/i;
const queue: Array<{ name: string; props: Record<string, string> }> = [];
let providerState: "idle" | "ready" | "failed" = "idle";

function config(): ClientAnalyticsConfig | null {
  if (typeof window === "undefined") return null;
  return window.__daftarAnalytics ?? null;
}

function optedOut(): boolean {
  if (typeof navigator === "undefined") return true;
  const current = config();
  if (current && !current.respectDnt) return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  const dnt = navigator.doNotTrack || (window as Window & { doNotTrack?: string }).doNotTrack;
  return dnt === "1" || dnt === "yes" || nav.globalPrivacyControl === true;
}

function isBot(): boolean {
  if (typeof navigator === "undefined") return true;
  const ua = navigator.userAgent || "";
  return !ua || BOT.test(ua);
}

function pledged(): boolean {
  try {
    return Boolean(window.localStorage.getItem("daftar-legal-pledge"));
  } catch {
    return false;
  }
}

function sessionId(): string | null {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const next = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    // Storage may be blocked or full even when the notebook is readable.
    return null;
  }
}

function cleanProps(props?: Props): Record<string, string> {
  const out: Record<string, string> = {};
  if (!props) return out;
  for (const [key, value] of Object.entries(props)) {
    if (value == null) continue;
    out[key] = String(value).slice(0, 40);
  }
  return out;
}

function currentPath(): string {
  return window.__daftarPath || "/";
}

export function setAnalyticsPath(path: string) {
  if (typeof window === "undefined") return;
  window.__daftarPath = path;
}

export function setAnalyticsConfig(next: ClientAnalyticsConfig) {
  if (typeof window === "undefined") return;
  window.__daftarAnalytics = next;
}

export function beginProviders() {
  if (typeof window === "undefined") return;
  providerState = "idle";
}

export function markProvidersReady() {
  providerState = "ready";
  const pending = queue.splice(0, queue.length);
  for (const item of pending) fanout(item.name, item.props);
}

export function markProvidersFailed() {
  providerState = "failed";
  queue.length = 0;
}

function payload(kind: string, extra: Record<string, unknown> = {}) {
  const id = sessionId();
  if (!id) return null;
  const params = new URLSearchParams(window.location.search);
  return {
    kind,
    sessionId: id,
    path: currentPath(),
    referrer: document.referrer ? new URL(document.referrer).hostname : "",
    utmSource: params.get("utm_source") || "",
    utmMedium: params.get("utm_medium") || "",
    utmCampaign: params.get("utm_campaign") || "",
    screen: `${window.screen.width}x${window.screen.height}`,
    language: navigator.language || "",
    dnt: optedOut(),
    ...extra,
  };
}

function send(body: Record<string, unknown> | null) {
  if (!body) return;
  const current = config();
  if (!current?.builtin || optedOut() || isBot() || !pledged()) return;
  const raw = JSON.stringify(body);
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([raw], { type: "application/json" });
      if (navigator.sendBeacon("/api/analytics/collect", blob)) return;
    }
    void fetch("/api/analytics/collect", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: raw,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // A blocked beacon must not break the page.
  }
}

function fanout(name: string, props: Record<string, string>) {
  try {
    window.clarity?.("event", name);
  } catch {
    // Provider script is optional.
  }
  try {
    window.umami?.track(name, props);
  } catch {
    // Provider script is optional.
  }
  try {
    window.plausible?.(name, { props });
  } catch {
    // Provider script is optional.
  }
  try {
    window.daftarTrack?.(name, props);
  } catch {
    // Provider script is optional.
  }
}

function enqueue(name: string, props: Record<string, string>) {
  if (providerState === "failed") return;
  if (providerState === "ready") {
    fanout(name, props);
    return;
  }
  if (queue.length >= 40) queue.shift();
  queue.push({ name, props });
}

export function track(name: string, props?: Props) {
  if (typeof window === "undefined" || !pledged() || optedOut() || isBot()) return;
  const clean = cleanProps(props);
  send(payload("event", { eventName: name, props: clean }));
  enqueue(name, clean);
}

export function trackPageview(path: string) {
  if (typeof window === "undefined" || !pledged() || optedOut() || isBot()) return;
  setAnalyticsPath(path);
  send(payload("pageview"));
}

export function startAnalyticsSession() {
  if (typeof window === "undefined" || optedOut() || isBot() || !pledged()) return () => undefined;
  const current = config();
  if (!current || current.blocked) return () => undefined;
  const started = Date.now();
  const path = window.location.pathname || "/";
  if (path !== "/") setAnalyticsPath(path);
  trackPageview(currentPath());
  const beat = window.setInterval(() => send(payload("heartbeat")), 30000);
  const leave = () => send(payload("leave", { durationMs: Date.now() - started }));
  window.addEventListener("pagehide", leave);
  if (current.builtin) observeVitals();
  return () => {
    window.clearInterval(beat);
    window.removeEventListener("pagehide", leave);
  };
}

function observeVitals() {
  const sendVital = (vitalName: string, vitalValue: number) => send(payload("vital", { vitalName, vitalValue }));
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav) sendVital("TTFB", nav.responseStart);
    const paint = performance.getEntriesByName("first-contentful-paint")[0];
    if (paint) sendVital("FCP", paint.startTime);
    else {
      const paintObserver = new PerformanceObserver((list) => {
        const entry = list.getEntries().find((item) => item.name === "first-contentful-paint");
        if (entry) {
          sendVital("FCP", entry.startTime);
          paintObserver.disconnect();
        }
      });
      paintObserver.observe({ type: "paint", buffered: true });
    }
  } catch {
    // Older browsers skip vitals.
  }
  try {
    let lcp = 0;
    const lcpObserver = new PerformanceObserver((list) => {
      const last = list.getEntries().at(-1);
      if (last) lcp = last.startTime;
    });
    lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });
    let cls = 0;
    const clsObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { value?: number; hadRecentInput?: boolean }>) {
        if (!entry.hadRecentInput) cls += entry.value ?? 0;
      }
    });
    clsObserver.observe({ type: "layout-shift", buffered: true });
    let inp = 0;
    const inpObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) inp = Math.max(inp, entry.duration);
    });
    inpObserver.observe({ type: "event", buffered: true, durationThreshold: 40 } as PerformanceObserverInit);
    let flushed = false;
    const flush = () => {
      if (flushed) return;
      flushed = true;
      if (lcp) sendVital("LCP", lcp);
      sendVital("CLS", cls);
      if (inp) sendVital("INP", inp);
      lcpObserver.disconnect();
      clsObserver.disconnect();
      inpObserver.disconnect();
    };
    window.addEventListener("pagehide", flush, { once: true });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  } catch {
    // Vitals stay unavailable when the browser has no observer.
  }
}
