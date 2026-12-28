import { test } from "node:test";
import assert from "node:assert/strict";
import { readings } from "./readings.ts";
import { GLOSSARY } from "./glossary.ts";

test("every excerpt identifies its original language, publisher and full article", () => {
  assert.equal(readings.emergency?.lang, "ar");
  for (const [term, item] of Object.entries(readings)) {
    assert.ok(term === "screen" || term === "fees" || GLOSSARY.some((entry) => entry.id === term), term);
    assert.ok(item?.source && item.quote.trim());
    const url = new URL(item.url);
    assert.equal(url.protocol, "https:");
    assert.notEqual(url.pathname, "/");
    assert.equal(/\p{Script=Arabic}/u.test(item.quote), item.lang === "ar");
  }
});
