import { sql } from "./db";
import { tickerExists } from "./ready";
import type { Holding, HoldingIntent, NoteRow, PortfolioPayload, UserSettings } from "./types";

const MAX_NOTE = 2000;
const MAX_SHARES = 1_000_000_000;
const MAX_PRICE = 10_000_000;

export function normalizeTicker(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const ticker = value.trim().toUpperCase();
  if (!/^[A-Z0-9]{2,8}$/.test(ticker)) return null;
  return ticker;
}

export function parseFinite(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return null;
  return n;
}

export async function loadPortfolio(owner: string): Promise<PortfolioPayload> {
  const watch = await sql<{ ticker: string }>(
    "select ticker from watchlist where owner = $1 order by created_at asc",
    [owner],
  );
  const holdings = await sql<Holding>(
    `select ticker, shares, avg_buy_price, intent, zakatable_assets_egp
     from holdings where owner = $1 order by ticker asc`,
    [owner],
  );
  const notes = await sql<NoteRow>(
    "select ticker, body, updated_at::text as updated_at from notes where owner = $1 order by ticker asc",
    [owner],
  );
  const settingsRows = await sql<UserSettings>(
    "select gold_21k_egp, gold_24k_egp, usd_egp from user_settings where owner = $1",
    [owner],
  );
  return {
    watchlist: watch.map((row) => row.ticker),
    holdings: holdings.map((row) => ({
      ticker: row.ticker,
      shares: Number(row.shares),
      avg_buy_price: Number(row.avg_buy_price),
      intent: row.intent === "trading" ? "trading" : "long_term",
      zakatable_assets_egp:
        row.zakatable_assets_egp == null ? null : Number(row.zakatable_assets_egp),
    })),
    notes,
    settings: settingsRows[0] ?? { gold_21k_egp: null, gold_24k_egp: null, usd_egp: null },
  };
}

export async function addWatch(owner: string, ticker: string): Promise<string | null> {
  if (!(await tickerExists(ticker))) return "السهم غير موجود في البيانات الموثقة";
  await sql(
    `insert into watchlist (owner, ticker) values ($1, $2)
     on conflict (owner, ticker) do nothing`,
    [owner, ticker],
  );
  return null;
}

export async function removeWatch(owner: string, ticker: string): Promise<void> {
  await sql("delete from watchlist where owner = $1 and ticker = $2", [owner, ticker]);
}

export async function upsertHolding(
  owner: string,
  input: {
    ticker: string;
    shares: number;
    avg_buy_price: number;
    intent: HoldingIntent;
    zakatable_assets_egp: number | null;
  },
): Promise<string | null> {
  if (!(await tickerExists(input.ticker))) return "السهم غير موجود في البيانات الموثقة";
  if (!(input.shares > 0) || input.shares > MAX_SHARES) return "عدد الأسهم غير صالح";
  if (input.avg_buy_price < 0 || input.avg_buy_price > MAX_PRICE) return "سعر الشراء غير صالح";
  if (input.intent !== "trading" && input.intent !== "long_term") return "نوع الحيازة غير صالح";
  if (
    input.zakatable_assets_egp != null &&
    (input.zakatable_assets_egp < 0 || input.zakatable_assets_egp > 1_000_000_000_000)
  ) {
    return "قيمة الأصول الزكوية غير صالحة";
  }
  await sql(
    `insert into holdings (owner, ticker, shares, avg_buy_price, intent, zakatable_assets_egp, updated_at)
     values ($1, $2, $3, $4, $5, $6, now())
     on conflict (owner, ticker) do update set
       shares = excluded.shares,
       avg_buy_price = excluded.avg_buy_price,
       intent = excluded.intent,
       zakatable_assets_egp = excluded.zakatable_assets_egp,
       updated_at = now()`,
    [
      owner,
      input.ticker,
      input.shares,
      input.avg_buy_price,
      input.intent,
      input.zakatable_assets_egp,
    ],
  );
  return null;
}

export async function removeHolding(owner: string, ticker: string): Promise<void> {
  await sql("delete from holdings where owner = $1 and ticker = $2", [owner, ticker]);
}

export async function upsertNote(owner: string, ticker: string, body: string): Promise<string | null> {
  if (!(await tickerExists(ticker))) return "السهم غير موجود في البيانات الموثقة";
  const text = body.trim();
  if (text.length === 0) {
    await sql("delete from notes where owner = $1 and ticker = $2", [owner, ticker]);
    return null;
  }
  if (text.length > MAX_NOTE) return "الملاحظة أطول من الحد المسموح";
  await sql(
    `insert into notes (owner, ticker, body, updated_at) values ($1, $2, $3, now())
     on conflict (owner, ticker) do update set body = excluded.body, updated_at = now()`,
    [owner, ticker, text],
  );
  return null;
}

export async function saveSettings(
  owner: string,
  settings: { gold_21k_egp: number | null; gold_24k_egp: number | null; usd_egp: number | null },
): Promise<string | null> {
  for (const value of [settings.gold_21k_egp, settings.gold_24k_egp, settings.usd_egp]) {
    if (value != null && (!(value > 0) || value > 1_000_000)) return "قيمة الإعداد غير صالحة";
  }
  await sql(
    `insert into user_settings (owner, gold_21k_egp, gold_24k_egp, usd_egp, updated_at)
     values ($1, $2, $3, $4, now())
     on conflict (owner) do update set
       gold_21k_egp = excluded.gold_21k_egp,
       gold_24k_egp = excluded.gold_24k_egp,
       usd_egp = excluded.usd_egp,
       updated_at = now()`,
    [owner, settings.gold_21k_egp, settings.gold_24k_egp, settings.usd_egp],
  );
  return null;
}
