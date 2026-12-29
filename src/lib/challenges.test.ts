import { test } from "node:test";
import assert from "node:assert/strict";
import { activity, splitDecision, cases, screenCase } from "./practice.ts";
import { chapters, order, type Lesson } from "./journey.ts";
import {
  pillarMedal,
  tiers,
  record,
  readMastery,
  report,
  puzzle,
  runway,
  xp,
  rank,
  type Mastery,
} from "./challenges.ts";
import { emptyLedger, readLedger } from "./ledger.ts";

const answers: Record<Lesson, number[]> = {
  cover: [20, 20, 18],
  safety: [3000, 9000, 14],
  shock: [1800, 900, 3],
  inflation: [1250, 1210, 6],
  gold: [9500, 10450, 1650],
  shop: [5, 6, 4],
  profits: [200, 50, 180],
  price: [20000, 2000, 12],
  screen: [0, 1, 2],
  invest: [510, 19, 51.5],
  future: [15000, 7000, 6500],
  risk: [1, 5500, 4000],
  split: [3000, 750, 450],
};
for (const id of order)
  test(id + ": actual solutions, retry, sequential tiers and replay", () => {
    let m: Mastery = {};
    assert.throws(() => record(m, id, 1, answers[id][1]));
    for (const tier of tiers) {
      const q = puzzle(id, tier);
      assert(q.choices.some((n) => q.accept(n)));
      const wrong = q.choices.find((n) => !q.accept(n))!;
      assert.notEqual(wrong, undefined);
      const miss = record(m, id, tier, wrong);
      assert.equal(miss.correct, false);
      assert.equal(rank(miss.mastery, id), tier);
      const hit = record(miss.mastery, id, tier, answers[id][tier]);
      assert.equal(hit.awarded, xp[tier]);
      const replay = record(hit.mastery, id, tier, answers[id][tier]);
      assert.equal(replay.awarded, 0);
      m = readMastery(replay.mastery);
      assert.equal(m[id]?.attempts[tier], 3);
    }
    assert.equal(report(m).points, 250);
  });
test("15 years of bills with inflation and a protected reserve", () => {
  assert(puzzle("future", 0).accept(16666.66));
  assert(!puzzle("future", 0).accept(16666.67));
  assert(!puzzle("future", 0).accept(9999));
  assert.equal(runway(20000, 0), 150);
  assert(puzzle("future", 1).accept(7000));
  assert(!puzzle("future", 2).accept(7000));
});
test("old visits cannot unlock stamps and forged solutions fail validation", () => {
  const legacy = { ...emptyLedger, version: 2, journey: { ...emptyLedger.journey, done: order } };
  const l = readLedger(JSON.stringify(legacy), "2026-01-01");
  assert.equal(report(l.mastery).points, 0);
  assert.equal(l.journey.done.length, 13);
  assert.throws(() => readMastery({ cover: { attempts: [1, 0, 0], solved: [5] } }));
  let m: Mastery = {};
  for (const id of order) for (const t of tiers) m = record(m, id, t, answers[id][t]).mastery;
  const saved = readLedger(JSON.stringify({ ...l, mastery: m }), "2026-01-01");
  assert.deepEqual(report(saved.mastery), { done: order, points: 3250, level: 7, stamped: true });
});

test("medals require every story in a pillar and upgrade together", () => {
  let m: Mastery = {};
  for (const chapter of chapters) {
    for (const t of tiers) {
      for (const id of chapter.lessons) {
        m = record(m, id, t, answers[id][t]).mastery;
        const all = id === chapter.lessons.at(-1);
        assert.equal(pillarMedal(m, chapter.lessons), t === 0 ? 0 : all ? t + 1 : t === 2 ? 2 : 0);
      }
    }
  }
  assert.equal(report(readMastery(m)).stamped, true);
});
test("all practice budgets have a feasible optimum and meaningful misses", () => {
  for (const id of order) {
    if (id === "screen" || id === "split") continue;
    for (const t of tiers) {
      const a = activity(id, t);
      const outcomes = Array.from({ length: a.count }, (_, i) => a.outcome(i + 1));
      assert.equal(outcomes.filter((o) => o.ok).length, 1, id + " " + t);
      assert(outcomes.every((o) => o.feedback && !/NaN|Infinity/.test(o.value)));
    }
  }
  assert.deepEqual(cases.map(screenCase), ["halal", "doubtful", "haram"]);
  assert.equal(splitDecision([3, 6, 1]), null);
  assert.equal(splitDecision([4, 6, 0]), null);
  assert(splitDecision([3, 5, 2]));
  assert(splitDecision([3, 5, 0]));
});
test("current living-cost cases preserve previously stored answers", () => {
  const all = Object.fromEntries(order.map((id) => [id, { attempts: [1, 1, 1], solved: answers[id] }]));
  assert.equal(report(readMastery(all)).points, 3250);
  assert.match(puzzle("cover", 2).story, /6,200/);
  assert.match(puzzle("cover", 2).why, /500/);
});
