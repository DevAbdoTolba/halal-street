import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { closes, priceWindow } from "./price-trail.ts";

test("trading session history is aligned and matches each saved stock close", () => {
  const saved = JSON.parse(readFileSync("data/egx_closes.json", "utf8"));
  const { stocks, metadata } = JSON.parse(readFileSync("data/egx_stocks.json", "utf8"));
  assert.deepEqual(saved.dates, Array.from(new Set(saved.dates)).sort());
  for (const s of stocks) {
    const values = saved.closes[s.ticker];
    assert.equal(values.length, saved.dates.length);
    const rows = closes(saved.dates, values);
    assert.ok(rows.length >= 66, s.ticker);
    assert.deepEqual(rows.at(-1), { time: metadata.price_session, close: s.financials.price_egp }, s.ticker);
  }
});
test("price view skips gaps, anchors changes to the selected period and supports flat series", () => {
  const rows = closes(["a", "b", "c", "d", "e", "f"], [100, null, 0, NaN, 25, 20]);
  assert.deepEqual(
    rows.map((p) => p.time),
    ["a", "e", "f"],
  );
  assert.equal(priceWindow(rows, 1), null);
  const short = priceWindow(rows, 2)!;
  assert.equal(short.high, 25);
  assert.equal(short.low, 20);
  assert.equal(short.points[0].x, 0);
  assert.equal(short.points[1].x, 100);
  assert.equal(short.points[1].change.toFixed(2), "-20.00");
  assert.equal(priceWindow(rows, 0)?.points[2].change, -80);
  assert.equal(priceWindow(closes(["a", "b"], [10, 10]), 0)?.points[1].y, 50);
});
