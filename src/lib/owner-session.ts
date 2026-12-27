import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";

const COOKIE = "daftar_owner";
const MAX_AGE = 12 * 60 * 60;
const attempts = globalThis as unknown as { ownerLoginHits?: number[] };

export function ownerLoginEnabled(): boolean {
  return Boolean(process.env.OWNER_PASSWORD?.trim() || process.env.OWNER_TOKEN?.trim());
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function sameSecret(input: string, expected: string): boolean {
  return timingSafeEqual(digest(input), digest(expected));
}

export function ownerSecretMatches(input: string): boolean {
  const value = input.trim();
  if (!value || value.length > 200) return false;
  const password = process.env.OWNER_PASSWORD?.trim() ?? "";
  const token = process.env.OWNER_TOKEN?.trim() ?? "";
  const passwordOk = password !== "" && sameSecret(value, password);
  const tokenOk = token !== "" && sameSecret(value, token);
  return passwordOk || tokenOk;
}

export function cronSecretMatches(input: string): boolean {
  const expected = process.env.CRON_SECRET?.trim() ?? "";
  if (!expected || !input || input.length > 200) return false;
  return sameSecret(input, expected);
}

export function allowOwnerLogin(): boolean {
  const now = Date.now();
  const recent = (attempts.ownerLoginHits ?? []).filter((stamp) => now - stamp < 60_000);
  if (recent.length >= 8) {
    attempts.ownerLoginHits = recent;
    return false;
  }
  recent.push(now);
  attempts.ownerLoginHits = recent;
  return true;
}

async function signingKey(): Promise<Buffer> {
  const existing = await sql<{ value: string }>("select value from app_secrets where id = $1", ["session"]);
  if (existing[0]?.value) return Buffer.from(existing[0].value, "hex");
  const value = randomBytes(32).toString("hex");
  await sql(
    `insert into app_secrets (id, value) values ($1, $2)
     on conflict (id) do nothing`,
    ["session", value],
  );
  const saved = await sql<{ value: string }>("select value from app_secrets where id = $1", ["session"]);
  return Buffer.from(saved[0]?.value ?? value, "hex");
}

function cookieValue(request: Request, name: string): string {
  const raw = request.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

function secureCookie(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  return proto === "https";
}

export async function ownerSessionCookie(request: Request): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = `v1.${exp}`;
  const mac = createHmac("sha256", await signingKey()).update(payload).digest("base64url");
  const secure = secureCookie(request) ? "; Secure" : "";
  return `${COOKIE}=${payload}.${mac}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${secure}`;
}

export function clearOwnerCookie(request: Request): string {
  const secure = secureCookie(request) ? "; Secure" : "";
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export async function hasOwnerSession(request: Request): Promise<boolean> {
  const raw = cookieValue(request, COOKIE);
  const [version, expText, mac] = raw.split(".");
  if (version !== "v1" || !expText || !mac) return false;
  const exp = Number(expText);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
  const expected = createHmac("sha256", await signingKey()).update(`${version}.${expText}`).digest("base64url");
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function sameOriginWrite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return true;
  if (site) return false;
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
