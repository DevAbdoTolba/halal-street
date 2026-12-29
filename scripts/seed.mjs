import { readFile } from "node:fs/promises";
import pg from "pg";
import { postgresUrl } from "../src/lib/postgres-url.ts";

const url = process.env.DATABASE_URL?.trim() ?? "";
if (url === "") {
  console.log("seed: DATABASE_URL is not set. The app seeds its local database on first start.");
  process.exit(0);
}

const stocksFile = JSON.parse(await readFile("data/egx_stocks.json", "utf8"));
const historyFile = JSON.parse(await readFile("data/egx_history.json", "utf8"));
const client = new pg.Client({
  connectionString: postgresUrl(process.env.DATABASE_URL_UNPOOLED?.trim() || url, true),
  connectionTimeoutMillis: 15000,
});
await client.connect();
try {
  await client.query("begin");
  await client.query("select pg_advisory_xact_lock(7272741)");
  const { rows } = await client.query("select exists(select 1 from stocks) as populated");
  if (rows[0].populated) {
    console.log("seed: keeping existing data");
  } else {
    await client.query(
      `insert into dataset_meta (id, payload) values ('stocks', $1::jsonb), ('history', $2::jsonb)
       on conflict (id) do nothing`,
      [
        JSON.stringify(stocksFile.metadata),
        JSON.stringify({ metadata: historyFile.metadata, annual_points: historyFile.annual_points }),
      ],
    );
    await client.query(
      `insert into stocks (ticker, payload, baseline_payload)
       select stock->>'ticker', stock, stock from jsonb_array_elements($1::jsonb) stock`,
      [JSON.stringify(stocksFile.stocks)],
    );
    await client.query(
      `insert into history_points (date, payload)
       select point->>'date', point from jsonb_array_elements($1::jsonb) point
       on conflict (date) do nothing`,
      [JSON.stringify(historyFile.monthly_points)],
    );
    console.log("seed: loaded " + stocksFile.stocks.length + " stocks and " + historyFile.monthly_points.length + " historical observations");
  }
  await client.query("commit");
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  await client.end();
}
