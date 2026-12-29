import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import { postgresUrl } from "../src/lib/postgres-url.ts";

const url = process.env.DATABASE_URL?.trim() ?? "";
const files = (await readdir("migrations").catch(() => []))
  .filter((f) => f.endsWith(".sql"))
  .sort();
if (process.env.VERCEL_ENV === "production") {
  for (const key of ["DATABASE_URL", "CRON_SECRET"]) {
    if (!process.env[key]?.trim()) throw new Error("Missing production variable " + key);
  }
  if (!files.length) throw new Error("No SQL migrations found");
}
if (url === "" || files.length === 0) {
  console.log("migrate: nothing to do");
  process.exit(0);
}
const client = new pg.Client({ connectionString: postgresUrl(process.env.DATABASE_URL_UNPOOLED?.trim() || url, true) });
await client.connect();
try {
  await client.query("set lock_timeout = '60s'");
  await client.query("select pg_advisory_lock(7272741)");
  await client.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const done = new Set((await client.query("select name from schema_migrations")).rows.map((r) => r.name));
  for (const file of files.filter((f) => !done.has(f))) {
    await client.query("begin");
    try {
      await client.query(await readFile(`migrations/${file}`, "utf8"));
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
      await client.query("commit");
      console.log(`migrate: applied ${file}`);
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  }
} finally {
  await client.end();
}
