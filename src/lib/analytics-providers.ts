export const PROVIDER_NAMES = ["builtin", "clarity", "vercel", "umami", "plausible"] as const;
export type ProviderName = (typeof PROVIDER_NAMES)[number];

export type AnalyticsEnv = Record<string, string | undefined>;

export type ProviderResolution = {
  requested: string[];
  active: ProviderName[];
  warnings: string[];
  builtin: boolean;
  respectDnt: boolean;
  disableInDev: boolean;
  blockedByDev: boolean;
  clarityId: string | null;
  umamiId: string | null;
  umamiScript: string | null;
  plausibleDomain: string | null;
  plausibleScript: string | null;
  vercel: boolean;
};

const warned = globalThis as unknown as { analyticsProviderWarnings?: string };

export function flagOn(value: string | undefined, defaultOn: boolean): boolean {
  if (value == null || value.trim() === "") return defaultOn;
  const normalized = value.trim().toLowerCase();
  if (["0", "false", "off", "no"].includes(normalized)) return false;
  if (["1", "true", "on", "yes"].includes(normalized)) return true;
  return defaultOn;
}

function read(env: AnalyticsEnv, ...keys: string[]): string {
  for (const key of keys) {
    const value = env[key]?.trim();
    if (value) return value;
  }
  return "";
}

export function validClarityId(value: string): boolean {
  return /^[A-Za-z0-9]{6,40}$/.test(value);
}

export function validUmamiId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function validHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function validPlausibleDomain(value: string): boolean {
  return /^(?=.{1,253}$)(?!-)[A-Za-z0-9-]{1,63}(?<!-)(\.(?!-)[A-Za-z0-9-]{1,63}(?<!-))+$/.test(value);
}

export function onVercel(env: AnalyticsEnv): boolean {
  return Boolean(env.VERCEL?.trim()) || env.NEXT_PUBLIC_VERCEL_ANALYTICS?.trim() === "1";
}

export function isDevHost(host: string | undefined): boolean {
  const value = (host ?? "").split(":")[0]?.trim().toLowerCase() ?? "";
  return value === "localhost" || value === "127.0.0.1" || value === "::1";
}

export function blockedByDev(env: AnalyticsEnv, host?: string): boolean {
  if (!flagOn(env.ANALYTICS_DISABLE_IN_DEV ?? env.NEXT_PUBLIC_ANALYTICS_DISABLE_IN_DEV, true)) return false;
  if ((env.NODE_ENV ?? "development") !== "production") return true;
  if (env.VERCEL_ENV === "preview" || env.VERCEL_ENV === "development") return true;
  return isDevHost(host);
}

function parseList(raw: string): { mode: "none" | "all" | "list"; names: string[]; unknown: string[] } {
  const parts = raw
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  const unique = [...new Set(parts)];
  if (unique.includes("none")) return { mode: "none", names: [], unknown: [] };
  if (unique.includes("all")) {
    const unknown = unique.filter((name) => name !== "all" && !PROVIDER_NAMES.includes(name as ProviderName));
    return { mode: "all", names: [...PROVIDER_NAMES], unknown };
  }
  const names: string[] = [];
  const unknown: string[] = [];
  for (const name of unique) {
    if (PROVIDER_NAMES.includes(name as ProviderName)) names.push(name);
    else unknown.push(name);
  }
  return { mode: "list", names, unknown };
}

export function resolveProviders(env: AnalyticsEnv, host?: string): ProviderResolution {
  const warnings: string[] = [];
  const raw = read(env, "ANALYTICS_PROVIDERS", "NEXT_PUBLIC_ANALYTICS_PROVIDERS");
  const parsed = raw ? parseList(raw) : { mode: "list" as const, names: ["builtin"], unknown: [] as string[] };
  for (const name of parsed.unknown) warnings.push(`Unknown analytics provider "${name}" was ignored.`);

  const respectDnt = flagOn(env.ANALYTICS_RESPECT_DNT ?? env.NEXT_PUBLIC_ANALYTICS_RESPECT_DNT, true);
  const disableInDev = flagOn(env.ANALYTICS_DISABLE_IN_DEV ?? env.NEXT_PUBLIC_ANALYTICS_DISABLE_IN_DEV, true);
  const devBlocked = blockedByDev(env, host);
  const legacyOff = !flagOn(env.ANALYTICS_ENABLED ?? env.NEXT_PUBLIC_ANALYTICS, true);

  const clarityRaw = read(env, "NEXT_PUBLIC_CLARITY_PROJECT_ID", "CLARITY_PROJECT_ID");
  const umamiIdRaw = read(env, "NEXT_PUBLIC_UMAMI_WEBSITE_ID", "UMAMI_WEBSITE_ID");
  const umamiScriptRaw = read(env, "NEXT_PUBLIC_UMAMI_SCRIPT_URL", "UMAMI_SCRIPT_URL");
  const plausibleRaw = read(env, "NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "PLAUSIBLE_DOMAIN");
  const plausibleScriptRaw = read(env, "NEXT_PUBLIC_PLAUSIBLE_SCRIPT_URL", "PLAUSIBLE_SCRIPT_URL") || "https://plausible.io/js/script.js";

  const clarityId = validClarityId(clarityRaw) ? clarityRaw : null;
  const umamiId = validUmamiId(umamiIdRaw) ? umamiIdRaw : null;
  const umamiScript = validHttpsUrl(umamiScriptRaw) ? umamiScriptRaw : null;
  const plausibleDomain = validPlausibleDomain(plausibleRaw) ? plausibleRaw : null;
  const plausibleScript = validHttpsUrl(plausibleScriptRaw) ? plausibleScriptRaw : null;
  const vercelReady = onVercel(env);

  if (clarityRaw && !clarityId) warnings.push("Clarity project id is invalid and was ignored.");
  if (umamiIdRaw && !umamiId) warnings.push("Umami website id is invalid and was ignored.");
  if (umamiScriptRaw && !umamiScript) warnings.push("Umami script URL must be https and was ignored.");
  if (plausibleRaw && !plausibleDomain) warnings.push("Plausible domain is invalid and was ignored.");
  if (read(env, "NEXT_PUBLIC_PLAUSIBLE_SCRIPT_URL", "PLAUSIBLE_SCRIPT_URL") && !plausibleScript) {
    warnings.push("Plausible script URL must be https and was ignored.");
  }

  const wanted = parsed.mode === "none" || legacyOff ? [] : parsed.names;
  const active: ProviderName[] = [];

  const consider = (name: ProviderName, ready: boolean, missing: string) => {
    if (!wanted.includes(name)) return;
    if (!ready) {
      if (parsed.mode === "list") warnings.push(missing);
      return;
    }
    active.push(name);
  };

  consider("builtin", true, "");
  consider("clarity", Boolean(clarityId), "Clarity was listed but NEXT_PUBLIC_CLARITY_PROJECT_ID is missing.");
  consider(
    "vercel",
    vercelReady,
    "Vercel Analytics was listed but this host is not Vercel, so it was skipped.",
  );
  consider(
    "umami",
    Boolean(umamiId && umamiScript),
    "Umami was listed but NEXT_PUBLIC_UMAMI_WEBSITE_ID or NEXT_PUBLIC_UMAMI_SCRIPT_URL is missing.",
  );
  consider("plausible", Boolean(plausibleDomain && plausibleScript), "Plausible was listed but NEXT_PUBLIC_PLAUSIBLE_DOMAIN is missing.");

  if (parsed.mode === "none" && raw.toLowerCase().includes("none") && raw.includes(",")) {
    warnings.push("ANALYTICS_PROVIDERS includes none, so every provider is off.");
  }

  const blocked = devBlocked || active.length === 0;
  return {
    requested: parsed.mode === "none" ? ["none"] : wanted,
    active: blocked && devBlocked ? [] : active,
    warnings,
    builtin: !blocked && active.includes("builtin"),
    respectDnt,
    disableInDev,
    blockedByDev: devBlocked,
    clarityId: !blocked && active.includes("clarity") ? clarityId : null,
    umamiId: !blocked && active.includes("umami") ? umamiId : null,
    umamiScript: !blocked && active.includes("umami") ? umamiScript : null,
    plausibleDomain: !blocked && active.includes("plausible") ? plausibleDomain : null,
    plausibleScript: !blocked && active.includes("plausible") ? plausibleScript : null,
    vercel: !blocked && active.includes("vercel"),
  };
}

export function warnProviders(resolution: ProviderResolution): void {
  const key = resolution.warnings.join("|");
  if (!key || warned.analyticsProviderWarnings === key) return;
  warned.analyticsProviderWarnings = key;
  console.warn(`[analytics] ${resolution.warnings.join(" ")}`);
}

export function contentSecurityPolicy(resolution: ProviderResolution): string {
  const scripts = new Set(["'self'", "'unsafe-inline'", "'unsafe-eval'"]);
  const connects = new Set(["'self'"]);
  const images = new Set(["'self'", "data:", "blob:"]);
  if (resolution.clarityId) {
    scripts.add("https://www.clarity.ms");
    scripts.add("https://*.clarity.ms");
    connects.add("https://www.clarity.ms");
    connects.add("https://*.clarity.ms");
    images.add("https://*.clarity.ms");
  }
  if (resolution.umamiScript) {
    const origin = new URL(resolution.umamiScript).origin;
    scripts.add(origin);
    connects.add(origin);
  }
  if (resolution.plausibleScript) {
    const origin = new URL(resolution.plausibleScript).origin;
    scripts.add(origin);
    connects.add(origin);
  }
  if (resolution.vercel) {
    scripts.add("https://va.vercel-scripts.com");
    connects.add("https://va.vercel-scripts.com");
    connects.add("https://vitals.vercel-insights.com");
  }
  return [
    "default-src 'self'",
    `script-src ${[...scripts].join(" ")}`,
    `connect-src ${[...connects].join(" ")}`,
    `img-src ${[...images].join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "worker-src 'self' blob:",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function clientAnalyticsConfig(env: AnalyticsEnv, host?: string) {
  const resolved = resolveProviders(env, host);
  return {
    builtin: resolved.builtin,
    clarityId: resolved.clarityId,
    umamiId: resolved.umamiId,
    umamiScript: resolved.umamiScript,
    plausibleDomain: resolved.plausibleDomain,
    plausibleScript: resolved.plausibleScript,
    vercel: resolved.vercel,
    respectDnt: resolved.respectDnt,
    blocked: resolved.active.length === 0,
  };
}
