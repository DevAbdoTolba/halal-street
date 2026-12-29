import { strict as assert } from "node:assert";
import { test } from "node:test";
import { clarityTool, replayAllowed } from "./clarity-consent.ts";

test("Clarity tool labels do not include tickers or arbitrary hash data", () => {
  assert.equal(clarityTool("#paper/EGAL"), "paper");
  assert.equal(clarityTool("#market/ABC/chart"), "market");
  assert.equal(clarityTool("#retire"), "retire");
  for (const hash of ["", "#all", "#secret", "#finance?cash=123", "#toString", "#%23paper"]) {
    assert.equal(clarityTool(hash), "index");
  }
});

test("missing browser storage never grants replay consent", () => {
  assert.equal(replayAllowed(), false);
});
