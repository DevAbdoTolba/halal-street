import { test } from "node:test";
import assert from "node:assert/strict";
import { accountValue, previewOrder, quantity } from "./training.ts";
import type { Stock } from "./types";

test("practice quantities accept whole shares in Arabic, Persian and Latin digits", () => {
  for (const str of ["100", "١٠٠", "۱۰۰"]) assert.equal(quantity(str), 100);
  for (const str of ["", "0", "-1", "1.5", "١٫٥", "1,2", "1e2", "1e-2", "1000000001"])
    assert.equal(quantity(str), 0);
});

test("a review includes shares already held, and moving cash into shares preserves total equity", () => {
  const order = previewOrder(97236.1, 100000, 10, 276.39, 100, "buy");
  assert(order.valid);
  assert.equal(order.amount.toFixed(2), "27639.00");
  assert.equal(order.after.toFixed(2), "69597.10");
  assert.equal(order.shares, 110);
  assert.equal(order.weight?.toFixed(2), "30.40");
  assert.equal((order.value * 0.2).toFixed(2), "6080.58");
  assert.equal(order.after + order.value, 100000);
});

test("selling all shares ends exposure, and selling more is not allowed", () => {
  const order = previewOrder(97236.1, 100000, 10, 276.39, 10, "sell");
  assert(order.valid);
  assert.equal(order.value, 0);
  assert.equal(order.weight, 0);
  assert.equal(order.after, 100000);
  assert.equal(previewOrder(100, 200, 10, 10, 11, "sell").valid, false);
});

test("exact spending limits allow floating-point rounding and reject overdraws", () => {
  assert.equal(previewOrder(0.3, 0.3, 0, 0.1, 3, "buy").max, 3);
  assert.equal(previewOrder(0.3, 0.3, 0, 0.1, 3, "buy").after, 0);
  assert.equal(previewOrder(100, 100, 0, 5, 21, "buy").valid, false);
  assert.equal(previewOrder(100, 100, 0, 0, 1, "buy").valid, false);
});

test("missing quotes suppress the allocation percentage instead of assuming zero", () => {
  const paper = { cash_egp: 100, positions: [{ ticker: "XYZ", shares: 2, avg_buy_price: 5 }], trades: [] };
  const stocks = new Map<string, Stock>();
  assert.equal(accountValue(paper, stocks), null);
  assert.equal(previewOrder(100, null, 0, 10, 2, "buy").weight, null);
  stocks.set("XYZ", { financials: { price_egp: 10 } } as Stock);
  assert.deepEqual(accountValue(paper, stocks), { total: 120, market: 20, profit: 10 });
});
