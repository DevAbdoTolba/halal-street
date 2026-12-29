"use client";

import { clarityTool, replayAllowed, signalReplayConsent } from "@/lib/clarity-consent";
import { readLegalPledge } from "@/lib/legal-pledge";
import { useEffect } from "react";
import {
  beginProviders,
  markProvidersFailed,
  markProvidersReady,
  setAnalyticsConfig,
  startAnalyticsSession,
  type ClientAnalyticsConfig,
} from "@/lib/analytics-client";

function loadScript(src: string, attrs: Record<string, string>): Promise<void> {
  const existing = document.querySelector(`script[data-daftar-analytics="${src}"]`);
  if (existing) return Promise.resolve();
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = src;
    script.defer = true;
    script.dataset.daftarAnalytics = src;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      resolve();
    };
    for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
    document.head.appendChild(script);
  });
}

function optedOut(respectDnt: boolean): boolean {
  if (!respectDnt) return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  const dnt = navigator.doNotTrack || (window as Window & { doNotTrack?: string }).doNotTrack;
  return dnt === "1" || dnt === "yes" || nav.globalPrivacyControl === true;
}

function isBot(): boolean {
  const ua = navigator.userAgent || "";
  return !ua || /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|pingdom|lighthouse|headless/i.test(ua);
}

async function ownerVisit(): Promise<boolean> {
  try {
    const res = await fetch("/api/owner/session", { credentials: "same-origin" });
    if (!res.ok) return true;
    const body = await res.json();
    return body?.owner !== false;
  } catch {
    // Leave external providers off if the owner's status is unknown.
    return true;
  }
}

function pledged(): boolean {
  return Boolean(readLegalPledge());
}

function tagTool() {
  if (window.location.pathname === "/tools" && replayAllowed()) {
    window.clarity?.("set", "daftar_tool", clarityTool(window.location.hash));
  }
}

function loadClarity(id: string) {
  // Queue consent before the Microsoft tag initializes.
  if (!window.clarity) {
    const queue: unknown[][] = [];
    window.clarity = Object.assign((...args: unknown[]) => { queue.push(args); }, { q: queue });
  }
  signalReplayConsent(true);
  tagTool();
  return loadScript(`https://www.clarity.ms/tag/${encodeURIComponent(id)}`, {});
}

async function loadProviders(config: ClientAnalyticsConfig) {
  if (config.blocked || optedOut(config.respectDnt) || isBot() || !pledged()) {
    markProvidersFailed();
    return;
  }
  beginProviders();
  if (await ownerVisit()) {
    markProvidersFailed();
    return;
  }
  const jobs: Array<Promise<void>> = [];
  if (config.clarityId && window.location.pathname === "/tools" && replayAllowed()) {
    jobs.push(loadClarity(config.clarityId));
  }
  if (config.umamiId && config.umamiScript) jobs.push(loadScript(config.umamiScript, { "data-website-id": config.umamiId }));
  if (config.plausibleDomain && config.plausibleScript) {
    jobs.push(loadScript(config.plausibleScript, { "data-domain": config.plausibleDomain }));
  }
  if (config.vercel) {
    const flags = window as Window & { __daftarVercelAnalytics?: boolean };
    jobs.push(
      import("@vercel/analytics")
        .then((mod) => {
          if (!flags.__daftarVercelAnalytics) {
            mod.inject({
              beforeSend(event) {
                const url = new URL(event.url, window.location.origin);
                if (url.pathname === "/analytics") return null;
                // Only report the page, never a ticker, search term or other URL input.
                return { ...event, url: url.origin + url.pathname };
              },
            });
            flags.__daftarVercelAnalytics = true;
          }
          // Events can have user-entered text. Keep only their fixed names.
          window.daftarTrack = (name) => mod.track(name);
        })
        .catch(() => undefined),
    );
  }
  if (config.vercel && process.env.NEXT_PUBLIC_VERCEL_SPEED_INSIGHTS === "1") {
    jobs.push(
      import("@vercel/speed-insights")
        .then((mod) => {
          const speed = window as Window & { __daftarVercelSpeed?: boolean };
          if (!speed.__daftarVercelSpeed) {
            mod.injectSpeedInsights();
            speed.__daftarVercelSpeed = true;
          }
        })
        .catch(() => undefined),
    );
  }
  await Promise.all(jobs);
  markProvidersReady();
}

export function AnalyticsRoot({ config }: { config: ClientAnalyticsConfig }) {
  useEffect(() => {
    setAnalyticsConfig(config);
    let stop = startAnalyticsSession();
    void loadProviders(config);
    const onSigned = () => {
      stop();
      setAnalyticsConfig(config);
      beginProviders();
      stop = startAnalyticsSession();
      void loadProviders(config);
    };
    const onStorage = () => {
      if (window.clarity && (!replayAllowed() || !pledged())) {
        signalReplayConsent(false);
        window.location.reload();
      }
    };
    window.addEventListener("hashchange", tagTool);
    window.addEventListener("storage", onStorage);
    window.addEventListener("daftar-legal-signed", onSigned);
    return () => {
      stop();
      window.removeEventListener("hashchange", tagTool);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("daftar-legal-signed", onSigned);
    };
  }, [config]);

  return null;
}
