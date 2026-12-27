import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { startupGuard } from "./startup.ts";

// Exercise the bootstrap independently of React and without browser storage.
function open(href: string, pending = true, online = true) {
  const loads: URL[] = [];
  const timers = new Set<() => void>();
  const listeners: Record<string, (e: unknown) => void> = {};
  function listen(name: string, handler: (e: unknown) => void) {
    listeners[name] = handler;
  }
  const dataset: Record<string, string> = {};
  const location = { href, replace: (next: string) => loads.push(new URL(next)) };
  runInNewContext(startupGuard, {
    URL, location, navigator: { onLine: online },
    history: { replaceState: (_state: unknown, _title: string, url: string) => { location.href = url; } },
    document: { addEventListener: listen, querySelector: () => pending, documentElement: { dataset } },
    window: { addEventListener: listen },
    setTimeout: (callback: () => void) => { timers.add(callback); return callback; },
    clearTimeout: (callback: () => void) => timers.delete(callback),
  });
  return {
    loads, dataset, location,
    timeout: () => { for (const tick of timers) tick(); },
    failed: () => listeners.error({ target: { tagName: "SCRIPT", src: "/_next/static/chunks/app/page.js" } }),
  };
}

test("a failed script triggers one fresh request and retains the current tool", () => {
  const href = "https://example.org/tools?sample=1#paper/EGAL";
  const first = open(href);
  first.failed();
  first.timeout();
  assert.equal(first.loads.length, 1);
  const second = open(first.loads[0].href);
  second.failed();
  second.timeout();
  assert.equal(second.location.href, href);
  assert.equal(second.loads.length, 0);
  assert.equal(second.dataset.daftarSlow, "true");
});

test("a stalled startup retries, while a mounted page or offline browser never auto-reloads", () => {
  const href = "https://example.org/";
  const stalled = open(href);
  stalled.timeout();
  assert.equal(stalled.loads.length, 1);
  for (const page of [open(href, false), open(href, true, false)]) {
    page.failed();
    page.timeout();
    assert.equal(page.loads.length, 0);
  }
});
