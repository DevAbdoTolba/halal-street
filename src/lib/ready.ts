import { readFile } from "node:fs/promises";
import path from "node:path";
import { sql } from "./db";
import type { HistoryFile, HistoryPoint, Stock, StocksFile } from "./types";

const cache = globalThis as unknown as { egxReady?: Promise<void> };

async function readJson<T>(file: string): Promise<T> {
  const full = path.join(process.cwd(), "data", file);
  return JSON.parse(await readFile(full, "utf8")) as T;
}

async function backfillBaseline(): Promise<void> {
  await sql("update stocks set baseline_payload = payload where baseline_payload is null");
}

async function seedIfEmpty(): Promise<void> {
  const existing = await sql<{ n: string | number }>("select count(*)::int as n from stocks");
  const count = Number(existing[0]?.n ?? 0);
  if (count > 0) {
    await backfillBaseline();
    return;
  }

  const stocksFile = await readJson<StocksFile>("egx_stocks.json");
  const historyFile = await readJson<HistoryFile>("egx_history.json");

  await sql(
    `insert into dataset_meta (id, payload) values ($1, $2::jsonb)
     on conflict (id) do update set payload = excluded.payload`,
    ["stocks", JSON.stringify(stocksFile.metadata)],
  );
  await sql(
    `insert into dataset_meta (id, payload) values ($1, $2::jsonb)
     on conflict (id) do update set payload = excluded.payload`,
    [
      "history",
      JSON.stringify({
        metadata: historyFile.metadata,
        annual_points: historyFile.annual_points,
      }),
    ],
  );

  for (const stock of stocksFile.stocks) {
    await sql(
      `insert into stocks (ticker, payload, baseline_payload) values ($1, $2::jsonb, $2::jsonb)
       on conflict (ticker) do update set payload = excluded.payload, baseline_payload = excluded.baseline_payload`,
      [stock.ticker, JSON.stringify(stock)],
    );
  }

  await sql(
    `update stocks set baseline_payload = payload where baseline_payload is null`,
  );

  for (const point of historyFile.monthly_points) {
    await sql(
      `insert into history_points (date, payload) values ($1, $2::jsonb)
       on conflict (date) do update set payload = excluded.payload`,
      [point.date, JSON.stringify(point)],
    );
  }
}

export async function ensureReady(): Promise<void> {
  cache.egxReady ??= seedIfEmpty().catch((error: unknown) => {
    cache.egxReady = undefined;
    throw error;
  });
  await cache.egxReady;
}

export async function getStocksMeta(): Promise<StocksFile["metadata"]> {
  await ensureReady();
  const rows = await sql<{ payload: StocksFile["metadata"] }>(
    "select payload from dataset_meta where id = $1",
    ["stocks"],
  );
  return rows[0].payload;
}

export async function getHistoryBundle(): Promise<{
  metadata: HistoryFile["metadata"];
  annual_points: HistoryFile["annual_points"];
  monthly_points: HistoryPoint[];
}> {
  await ensureReady();
  const metaRows = await sql<{
    payload: { metadata: HistoryFile["metadata"]; annual_points: HistoryFile["annual_points"] };
  }>("select payload from dataset_meta where id = $1", ["history"]);
  const points = await sql<{ payload: HistoryPoint }>(
    "select payload from history_points order by date asc",
  );
  return {
    metadata: metaRows[0].payload.metadata,
    annual_points: metaRows[0].payload.annual_points,
    monthly_points: points.map((row) => row.payload),
  };
}

export async function listStocks(): Promise<Stock[]> {
  await ensureReady();
  const rows = await sql<{ payload: Stock }>("select payload from stocks order by ticker asc");
  return rows.map((row) => row.payload);
}

export async function getStock(ticker: string): Promise<Stock | null> {
  await ensureReady();
  const rows = await sql<{ payload: Stock }>("select payload from stocks where ticker = $1", [
    ticker.toUpperCase(),
  ]);
  return rows[0]?.payload ?? null;
}

export async function tickerExists(ticker: string): Promise<boolean> {
  const stock = await getStock(ticker);
  return stock != null;
}
