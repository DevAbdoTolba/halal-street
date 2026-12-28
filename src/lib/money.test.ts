import { test } from "node:test";
import assert from "node:assert/strict";
import { budget, calendarAmounts, calendarDemo, openingExample } from "./journey.ts";
import { emptyLedger, parseMoney, readLedger } from "./ledger.ts";
import { maxDailyEgp, maxEgp, maxPiastres, moneyStep } from "./money.ts";

test("opening, old and larger examples count only fully funded days", () => {
  assert.equal(calendarAmounts(openingExample.cash, openingExample.daily).days, 60);
  assert.equal(calendarAmounts(openingExample.cash, 400).days, 75);
  assert.equal(calendarAmounts(3000, 150).days, 20);
  assert.equal(calendarAmounts(10000, 340).days, 29);
  assert.equal(calendarAmounts(3_000_000, 1000).days, 3000);
  assert.equal(calendarAmounts(0, 0.01).days, 0);
  // Division of binary floats would incorrectly count only two days.
  assert.deepEqual(calendarAmounts(0.3, 0.1), { cash: 30, spending: 300, days: 3 });
});

test("a calendar can always become a monthly budget and round-trip in a backup", () => {
  for (const [cash, daily] of [
    [3000, 150],
    [125000.5, 625.25],
    [maxEgp, maxDailyEgp],
    [maxEgp, 0.01],
  ]) {
    const plan = calendarDemo(cash, daily);
    const { journey } = emptyLedger;
    const scenarios = { cover: { cash, daily }, safety: { ...plan } };
    const saved = JSON.stringify({ ...emptyLedger, journey: { ...journey, scenarios, plan } });
    const restored = readLedger(saved, "2026-01-01").journey;
    assert.deepEqual(restored.plan, plan);
    assert.deepEqual(restored.scenarios, scenarios);
    assert.equal(budget(plan).days, calendarAmounts(cash, daily).days);
  }
  assert.equal(calendarDemo(125000.5, 625.25).spending, 1875750);
  assert.equal(parseMoney("٩٬٩٩٩٬٩٩٩٬٩٩٩٫٩٩"), maxPiastres);
});
test("reject zero daily spending, invalid precision and amounts that overflow the monthly budget", () => {
  for (const [cash, daily] of [
    [1, 0],
    [2, -1],
    [-1, 1],
    [1.001, 1],
    [3, 0.001],
    [1, maxDailyEgp + 0.01],
    [maxEgp + 0.01, 100],
    [Infinity, 5],
    [5, NaN],
  ]) {
    assert.throws(() => calendarAmounts(cash, daily));
    const data = {
      ...emptyLedger,
      journey: { ...emptyLedger.journey, scenarios: { cover: { cash, daily } } },
    };
    assert.throws(() => readLedger(JSON.stringify(data), "2026-01-01"));
  }
});
test("money increments scale with the amount and reverse at powers of ten", () => {
  assert.equal(moneyStep(500, 1), 10);
  assert.equal(moneyStep(30_000, 1), 1000);
  for (const base of [1, 10, 100, 1000, 10000, 100000, 1000000]) {
    const below = base - moneyStep(base, -1);
    assert.equal(below + moneyStep(below, 1), base);
  }
});
