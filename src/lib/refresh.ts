import {snapshot} from "./valuations";
import { sql } from "./db";
import { refreshMarketCache } from "./ohlc";
import { ensureReady } from "./ready";
import { applyRefreshedPrice } from "./revalue";
import type { Stock, StocksFile } from "./types";
import { fetchYahooClose, isStaleOrasPrice, mapPool, skipsYahoo } from "./yahoo";

export type RefreshTrigger = "manual" | "schedule_open" | "schedule_close" | "startup_catchup";

export type RefreshStatus = {
  last_refreshed_at: string | null;
  last_refreshed_at_cairo: string | null;
  last_trigger: string | null;
  price_session: string | null;
  updated_count: number;
  skipped: string[];
  failed: string[];
  usd_egp_rate: number | null;
  source_note_ar: string;
};

type RefreshRow = {
  last_refreshed_at: string | Date | null;
  last_trigger: string | null;
  payload: Partial<RefreshStatus> | string;
};

const lock = globalThis as unknown as { egxRefreshLock?: Promise<RefreshStatus> };

function cairoLabel(iso: string | null): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("ar-EG", {
    timeZone: "Africa/Cairo",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function asIso(value: string | Date | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export async function getRefreshStatus(): Promise<RefreshStatus> {
  await ensureReady();
  const rows = await sql<RefreshRow>(
    "select last_refreshed_at, last_trigger, payload from refresh_state where id = $1",
    ["prices"],
  );
  const meta = await sql<{ payload: StocksFile["metadata"] }>(
    "select payload from dataset_meta where id = $1",
    ["stocks"],
  );
  const row = rows[0];
  const payload = typeof row?.payload === "string" ? JSON.parse(row.payload) : row?.payload ?? {};
  const iso = asIso(row?.last_refreshed_at ?? null);
  return {
    last_refreshed_at: iso,
    last_refreshed_at_cairo: cairoLabel(iso),
    last_trigger: row?.last_trigger ?? null,
    price_session: payload.price_session ?? meta[0]?.payload.price_session ?? null,
    updated_count: payload.updated_count ?? 0,
    skipped: payload.skipped ?? [],
    failed: payload.failed ?? [],
    usd_egp_rate: payload.usd_egp_rate ?? meta[0]?.payload.usd_egp_rate ?? null,
    source_note_ar: iso
      ? "آخر تحديث للأسعار من سلسلة إقفال Yahoo Finance، مع احتمال تأخر يقارب 15 دقيقة. القوائم المالية تبقى ربع سنوية."
      : "الأسعار المعروضة هي إقفال 24 ديسمبر 2026 الموثق إلى أن يتم التحديث.",
  };
}

async function loadRows(): Promise<Array<{ ticker: string; payload: Stock; baseline: Stock }>> {
  const rows = await sql<{ ticker: string; payload: Stock; baseline_payload: Stock | null }>(
    "select ticker, payload, baseline_payload from stocks order by ticker asc",
  );
  return rows.map((row) => ({
    ticker: row.ticker,
    payload: row.payload,
    baseline: row.baseline_payload ?? row.payload,
  }));
}

async function runRefresh(trigger: RefreshTrigger): Promise<RefreshStatus> {
  await ensureReady();
  const rows = await loadRows();
  const skipped: string[] = [];
  const failed: string[] = [];
  let updated = 0;
  const fresh:string[]=[];
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Cairo"}).format(new Date());
  let latestSession: string | null = null;

  await mapPool(rows, 5, async (row) => {
    if (skipsYahoo(row.ticker)) {
      skipped.push(row.ticker);
      return;
    }
    try {
      const quote = await fetchYahooClose(row.baseline.yahoo_symbol || `${row.ticker}.CA`);
      if (isStaleOrasPrice(row.ticker, quote.price)) {
        skipped.push(row.ticker);
        return;
      }
      const next = applyRefreshedPrice(row.baseline, row.payload, quote.price, quote.previousClose);
      await sql("update stocks set payload = $2::jsonb where ticker = $1", [
        row.ticker,
        JSON.stringify(next),
      ]);
      updated += 1;
      if(quote.sessionDate===today)fresh.push(row.ticker);
      if (quote.sessionDate && (!latestSession || quote.sessionDate > latestSession)) {
        latestSession = quote.sessionDate;
      }
    } catch {
      failed.push(row.ticker);
    }
  });

  let usdRate: number | null = null;
  try {
    const fx = await fetchYahooClose("EGP=X");
    usdRate = fx.price;
    const metaRows = await sql<{ payload: StocksFile["metadata"] }>(
      "select payload from dataset_meta where id = $1",
      ["stocks"],
    );
    const metadata = { ...metaRows[0].payload, usd_egp_rate: fx.price };
    await sql("update dataset_meta set payload = $2::jsonb where id = $1", [
      "stocks",
      JSON.stringify(metadata),
    ]);
  } catch {
    failed.push("EGP=X");
  }

  const now = new Date().toISOString();
  const statusPayload = {
    price_session: latestSession,
    updated_count: updated,
    skipped,
    failed,
    usd_egp_rate: usdRate,
  };
  await sql(
    `insert into refresh_state (id, last_refreshed_at, last_trigger, payload)
     values ($1, $2, $3, $4::jsonb)
     on conflict (id) do update set
       last_refreshed_at = excluded.last_refreshed_at,
       last_trigger = excluded.last_trigger,
       payload = excluded.payload`,
    ["prices", now, trigger, JSON.stringify(statusPayload)],
  );
  try {
    await refreshMarketCache();
  } catch (error) {
    console.error("ohlc cache", error instanceof Error ? error.message : "failed");
  }
  if(updated)await snapshot(null,null,"refresh",fresh);
  return getRefreshStatus();
}

const MANUAL_COOLDOWN_MS = 15 * 60 * 1000;

export async function claimManualRefresh(): Promise<boolean> {
  await ensureReady();
  const cutoff = new Date(Date.now() - MANUAL_COOLDOWN_MS).toISOString();
  const rows = await sql<{ id: string }>(
    `insert into refresh_state (id, last_refreshed_at, last_trigger, payload)
     values ($1, now(), $2, '{}'::jsonb)
     on conflict (id) do update set
       last_refreshed_at = excluded.last_refreshed_at,
       last_trigger = excluded.last_trigger
     where refresh_state.last_refreshed_at is null
        or refresh_state.last_refreshed_at < $3::timestamptz
     returning id`,
    ["manual_gate", "manual", cutoff],
  );
  return rows.length > 0;
}

export async function refreshPrices(trigger: RefreshTrigger): Promise<RefreshStatus> {
  if (lock.egxRefreshLock) return lock.egxRefreshLock;
  lock.egxRefreshLock = runRefresh(trigger).finally(() => {
    lock.egxRefreshLock = undefined;
  });
  return lock.egxRefreshLock;
}

export function cairoParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const weekday = get("weekday");
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    dateKey: `${get("year")}-${get("month")}-${get("day")}`,
    weekday: dayMap[weekday] ?? -1,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
  };
}

export function isEgxTradingDay(weekday: number): boolean {
  return weekday >= 0 && weekday <= 4;
}
