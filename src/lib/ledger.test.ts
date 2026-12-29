import { test } from "node:test";
import assert from "node:assert/strict";
import { cairoDay, emptyLedger, parseMoney, readLedger, byDay, progress, type Entry } from "./ledger.ts";

test("money inputs keep piastres, including Arabic and Persian digits", () => {
  for (const input of ["1,234.50", "١٬٢٣٤٫٥", "۱۲۳۴.۵"]) assert.equal(parseMoney(input), 123450);
  assert.equal(parseMoney("0.29"), 29);
  for (const input of ["1,2", "2.345", "1e6", "-3", "٤٠ج", "", "10000000000"]) assert.equal(parseMoney(input), null);
});

const entries: Entry[] = [
  { id: "3", day: "2026-01-04", amount: 400, note: "مصروف" },
  { id: "2", day: "2026-01-04", amount: 300, note: "" },
  { id: "1", day: "2025-12-31", amount: 0, note: "" },
];
const ledger = { ...emptyLedger, entries };

test("dates follow Cairo midnight and keep the newest check-in first on the same day", () => {
  assert.equal(cairoDay(new Date("2025-12-31T22:01Z")), "2026-01-01");
  assert.deepEqual(byDay([entries[2], entries[0], entries[1]]), entries);
});

test("progress compares snapshots, including after deleting or editing an entry", () => {
  assert.equal(progress({ ...ledger, entries: [entries[0]] }).change, null);
  assert.deepEqual(progress(ledger), { change: 100, suggestGoal: true, remaining: null });
  assert.equal(progress({ ...ledger, entries: [entries[0], entries[2]] }).change, 400);
  const goal = { name: "طوارئ", target: 350 };
  assert.equal(progress({ ...ledger, goal }).remaining, 0);
  const edited = [{ ...entries[0], amount: 200 }, ...entries.slice(1)];
  assert.deepEqual(progress({ ...ledger, goal, entries: edited }), { change: -100, suggestGoal: false, remaining: 150 });
});

test("backups round trip and reject duplicate, invalid or future entries and malformed goals", () => {
  const restore = (rows: Entry[]) => readLedger(JSON.stringify({ ...ledger, entries: rows }), "2026-01-05");
  assert.deepEqual(restore(entries), ledger);
  assert.throws(() => restore([...entries, entries[0]]));
  assert.throws(() => readLedger(JSON.stringify({ ...ledger, goal: { target: 0 } }), "2026-01-05"));
  for (const changes of [{ day: "2025-02-29" }, { day: "2026-01-06" }, { amount: -1 }, { amount: 0.1 }]) {
    assert.throws(() => restore([{ ...entries[0], ...changes }]));
  }
});

test("version 1 notebook backups retain all check-ins on upgrade", () => {
  const original = JSON.stringify({ version: 1, goal: null, entries });
  assert.deepEqual(readLedger(original, "2026-02-01"), ledger);
  assert.throws(() => readLedger(JSON.stringify({ ...ledger, journey: { ...ledger.journey, active: "bad" } }), "2026-02-01"));
});
