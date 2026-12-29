import cron from "node-cron";
import { cairoParts, getRefreshStatus, isEgxTradingDay, refreshPrices } from "./refresh";
import { sql } from "./db";

const state = globalThis as unknown as { egxSchedulerStarted?: boolean };

async function markSlot(slot: "open" | "close", dateKey: string) {
  const rows = await sql<{ payload: Record<string, unknown> | string }>(
    "select payload from refresh_state where id = $1",
    ["schedule"],
  );
  const current =
    typeof rows[0]?.payload === "string"
      ? (JSON.parse(rows[0].payload) as Record<string, unknown>)
      : (rows[0]?.payload ?? {});
  current[slot] = dateKey;
  await sql(
    `insert into refresh_state (id, last_refreshed_at, last_trigger, payload)
     values ($1, now(), $2, $3::jsonb)
     on conflict (id) do update set payload = excluded.payload, last_trigger = excluded.last_trigger, last_refreshed_at = now()`,
    ["schedule", slot, JSON.stringify(current)],
  );
}

async function slotDone(slot: "open" | "close", dateKey: string): Promise<boolean> {
  const rows = await sql<{ payload: Record<string, unknown> | string }>(
    "select payload from refresh_state where id = $1",
    ["schedule"],
  );
  if (!rows[0]) return false;
  const payload =
    typeof rows[0].payload === "string"
      ? (JSON.parse(rows[0].payload) as Record<string, unknown>)
      : rows[0].payload;
  return payload[slot] === dateKey;
}

async function tick() {
  const now = cairoParts();
  if (!isEgxTradingDay(now.weekday)) return;
  const minutes = now.hour * 60 + now.minute;

  if (minutes >= 10 * 60 + 5 && minutes < 14 * 60 + 35) {
    if (!(await slotDone("open", now.dateKey))) {
      await refreshPrices(minutes === 10 * 60 + 5 ? "schedule_open" : "startup_catchup");
      await markSlot("open", now.dateKey);
    }
  }

  if (minutes >= 14 * 60 + 35) {
    if (!(await slotDone("close", now.dateKey))) {
      await refreshPrices(minutes === 14 * 60 + 35 ? "schedule_close" : "startup_catchup");
      await markSlot("close", now.dateKey);
    }
  }
}

export async function runDueRefresh(): Promise<{ ran: boolean; reason: string }> {
  const now = cairoParts();
  if (!isEgxTradingDay(now.weekday)) return { ran: false, reason: "outside_week" };
  const minutes = now.hour * 60 + now.minute;
  if (minutes >= 14 * 60 + 35) {
    if (await slotDone("close", now.dateKey)) return { ran: false, reason: "already_ran" };
    await refreshPrices("schedule_close");
    await markSlot("close", now.dateKey);
    return { ran: true, reason: "close" };
  }
  if (minutes >= 10 * 60 + 5) {
    if (await slotDone("open", now.dateKey)) return { ran: false, reason: "already_ran" };
    await refreshPrices("schedule_open");
    await markSlot("open", now.dateKey);
    return { ran: true, reason: "open" };
  }
  return { ran: false, reason: "not_due" };
}

export function startPriceScheduler() {
  // Vercel Cron invokes the authenticated route instead of starting timers on every cold start.
  if (process.env.VERCEL || state.egxSchedulerStarted) return;
  state.egxSchedulerStarted = true;
  const run = () => {
    void tick().catch((error: unknown) => {
      console.error("price scheduler", error instanceof Error ? error.message : "failed");
    });
  };
  cron.schedule(
    "5 10 * * 0-4",
    () => {
      void refreshPrices("schedule_open")
        .then(() => markSlot("open", cairoParts().dateKey))
        .catch((error: unknown) => {
          console.error("open refresh", error instanceof Error ? error.message : "failed");
        });
    },
    { timezone: "Africa/Cairo" },
  );
  cron.schedule(
    "35 14 * * 0-4",
    () => {
      void refreshPrices("schedule_close")
        .then(() => markSlot("close", cairoParts().dateKey))
        .catch((error: unknown) => {
          console.error("close refresh", error instanceof Error ? error.message : "failed");
        });
    },
    { timezone: "Africa/Cairo" },
  );
  run();
  setInterval(run, 60_000);
}

export async function schedulerSnapshot() {
  return getRefreshStatus();
}
