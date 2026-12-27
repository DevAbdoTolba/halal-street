import { readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_URL?.trim() ?? "";
if (url === "") {
  console.log("seed: DATABASE_URL is not set. The app seeds its local database on first start.");
  process.exit(0);
}

const stocksFile = JSON.parse(await readFile("data/egx_stocks.json", "utf8"));
const historyFile = JSON.parse(await readFile("data/egx_history.json", "utf8"));
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url,
  ssl: /sslmode=require/i.test(url) ? { rejectUnauthorized: false } : undefined,
});
await client.connect();
try {
  const existing = await client.query("select count(*)::int as n from stocks");
  if (Number(existing.rows[0]?.n ?? 0) > 0) {
    console.log("seed: stocks already present");
    return;
  }
  await client.query(
    `insert into dataset_meta (id, payload) values ($1, $2::jsonb)
     on conflict (id) do update set payload = excluded.payload`,
    ["stocks", JSON.stringify(stocksFile.metadata)],
  );
  await client.query(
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
    await client.query(
      `insert into stocks (ticker, payload, baseline_payload) values ($1, $2::jsonb, $2::jsonb)
       on conflict (ticker) do update set payload = excluded.payload, baseline_payload = excluded.baseline_payload`,
      [stock.ticker, JSON.stringify(stock)],
    );
  }
  for (const point of historyFile.monthly_points) {
    await client.query(
      `insert into history_points (date, payload) values ($1, $2::jsonb)
       on conflict (date) do update set payload = excluded.payload`,
      [point.date, JSON.stringify(point)],
    );
  }
  console.log(`seed: inserted ${stocksFile.stocks.length} stocks`);
} finally {
  await client.end();
}
