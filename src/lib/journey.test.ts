import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  budget,
  example,
  freshJourney,
  lossScenario,
  ownership,
  project,
  purchasingPower,
  readJourney,
  recommend,
} from "./journey.ts";
import { eligible, screenRatios } from "./criteria.ts";
import { replay, seriesValue } from "./history-math.ts";
import type { Stock, HistoryPoint } from "./types.ts";

test("days of cover, partial last month and shortfalls", () => {
  assert.equal(budget(example).days, 20);
  assert.equal(budget({ ...example, spending: 360000 }).days, 25);
  assert.equal(budget({ ...example, spending: 0 }).days, null);
  const partial = budget({ ...example, cash: 420000 });
  assert.equal(partial.emergency, 30000);
  assert.equal(partial.available, 120000);
  assert.equal(partial.monthsLeft, 1);
  assert.equal(budget(example, 0).monthsLeft, 3);
  const short = budget({ ...example, income: 0 });
  assert.equal(short.net, -450000);
  assert.equal(short.available, 0);
  assert.equal(short.monthsLeft, null);
});
test("envelopes reconcile each piastre, without counting emergency contributions twice", () => {
  for (let n = 0; n < 3000; n++) {
    const b = budget({
      ...example,
      income: example.spending + n,
      saving: n % 333,
      preserve: 25,
      growth: 60,
      opportunity: 15,
    });
    assert.equal(b.emergency + b.growth + b.preserve + b.opportunity + b.free, n);
    assert(b.free >= 0 && b.free <= 2);
    assert(b.opportunity <= b.available * 0.15);
  }
});
test("saved progress validates routes, plan allocations and scenarios", () => {
  const j = { ...freshJourney, plan: example, scenarios: { risk: { loss: 40 } } };
  assert.deepEqual(readJourney(j), j);
  for (const invalid of [
    { opportunity: 16 },
    { preserve: 80, growth: 30 },
    { saving: 150001 },
    { months: 2 },
    { income: -10 },
  ])
    assert.throws(() => readJourney({ ...j, plan: { ...example, ...invalid } }));
  assert.throws(() => readJourney({ ...j, scenarios: { risk: { loss: Infinity } } }));
});
test("ready for the next discovery, ability to skip and resume", () => {
  assert.equal(recommend(freshJourney, 100), "safety");
  assert.equal(recommend({ ...freshJourney, active: "profits", plan: example }), "profits");
  assert.equal(recommend({ ...freshJourney, plan: { ...example, income: 0 } }), "shock");
  assert.equal(recommend({ ...freshJourney, done: ["cover", "safety"], skipped: ["shock"] }), "inflation");
});
test("dividends follow net profit and payout, not turnover", () => {
  assert.deepEqual(ownership(5, 10000, 8000, 50), {
    profit: 2000,
    distributed: 1000,
    retained: 1000,
    dividend: 50,
  });
  assert.equal(ownership(5, 1000, 2000, 100).dividend, 0);
  assert.equal(ownership(100, 9000, 8000, 0).dividend, 0);
});
test("loss, recovery and correlated losses across companies", () => {
  assert.deepEqual(lossScenario(10000, 50, 20, 10), {
    concentrated: 5000,
    mixed: 9000,
    diversified: 8200,
    recovery: 100,
  });
  assert.equal(lossScenario(10000, 50, 20, 50).diversified, 5000);
});
test("retirement uses end-of-month contributions and real purchasing power", () => {
  assert.equal(purchasingPower(1000, 25, 1), 800);
  assert.equal(project(1000, 20, 0, 0, 500, 4).total, 240000);
  assert.equal(project(0, 10, 0, 0, 500, 0).needed, null);
  assert.equal(project(1000, 0, 10, 5, 0, 4).total, 0);
  for (const rate of [-10, 0, 8]) {
    const result = project(1000, 15, rate, 8, 5000, 4);
    assert.equal(Math.sign(result.total - result.paid), Math.sign(rate));
    assert(result.real < result.total);
    const target = project(result.needed!, 15, rate, 8, 5000, 4);
    assert(Math.abs(target.income - 5000) < 1e-6);
  }
});
test("review margins and practice exclusions are conservative", () => {
  assert.equal(screenRatios(27, 27, 4), "halal");
  assert.equal(screenRatios(30, 30, 5), "doubtful");
  assert.equal(screenRatios(30.1, 0, 1), "haram");
  assert.equal(screenRatios(0, null, 2), "doubtful");
  assert.equal(screenRatios(null, 0, 5.1), "haram");
  const stocks: Stock[] = JSON.parse(readFileSync("data/egx_stocks.json", "utf8")).stocks;
  const s = stocks.find((s) => s.ticker === "EGAL")!;
  assert(eligible(s));
  for (const reason of [
    { business_activity_compliant: false },
    { boycott_flag: true },
    { shariah_status: "doubtful" as const },
    { aaoifi_ratios: { ...s.aaoifi_ratios, non_compliant_income_pct: null } },
  ])
    assert(!eligible({ ...s, ...reason }));
});
test("monthly replay rebases an arbitrary window, excludes future lows and shows peak-to-trough drawdown", () => {
  assert.equal(replay([1, 0], 1000, 1), null);
  const r = replay([10, 20, 15, 5], 1000, 2)!;
  assert.equal(r.amount, 1500);
  assert.equal(r.drawdown, 25);
  assert.equal(r.low, 1000);
  const flat = replay(Array(13).fill(1), 1000, 12, 1, 10)!;
  assert.equal(flat.amount, 990);
  assert.equal(Math.round(flat.real), 900);
  const points: HistoryPoint[] = JSON.parse(readFileSync("data/egx_history.json", "utf8")).monthly_points;
  const series = points
    .filter((p) => p.date >= "2025-12" && p.date < "2027")
    .map((p) => seriesValue(p, "EGAL", "egp"));
  assert.equal(replay(series, 1000, 2)!.amount.toFixed(2), "972.40");
  assert.equal(replay(series, 1000, 12)!.amount.toFixed(2), "1234.01");
});

test("a longer safety target changes the gap, never today's coverage", () => {
  const plan = { ...example, cash: 2400000, spending: 900000, income: 1500000, saving: 600000 };
  for (const [months, gap, wait] of [[1, 0, 0], [3, 300000, 1], [6, 3000000, 5], [9, 5700000, 10]]) {
    const result = budget({ ...plan, months });
    assert.equal(result.days, 80);
    assert.equal(result.gap, gap);
    assert.equal(result.monthsLeft, wait);
    assert.equal(result.emergency, Math.min(gap, plan.saving));
  }
});
