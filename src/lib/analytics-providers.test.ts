import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contentSecurityPolicy, resolveProviders } from "./analytics-providers.ts";

const prod = { NODE_ENV: "production", ANALYTICS_DISABLE_IN_DEV: "0" };

describe("analytics provider selection", () => {
  it("defaults to builtin only when unset", () => {
    const resolved = resolveProviders(prod, "daftar.example");
    assert.deepEqual(resolved.active, ["builtin"]);
    assert.equal(resolved.builtin, true);
    assert.equal(resolved.clarityId, null);
  });

  it("ignores case, spaces, and duplicates", () => {
    const resolved = resolveProviders(
      {
        ...prod,
        ANALYTICS_PROVIDERS: " Builtin, CLARITY, builtin ",
        NEXT_PUBLIC_CLARITY_PROJECT_ID: "abcd1234",
      },
      "daftar.example",
    );
    assert.deepEqual(resolved.active, ["builtin", "clarity"]);
  });

  it("treats none as a full shutdown", () => {
    const resolved = resolveProviders({ ...prod, ANALYTICS_PROVIDERS: "none" }, "daftar.example");
    assert.deepEqual(resolved.active, []);
    assert.equal(resolved.builtin, false);
  });

  it("enables only credentialed providers for all", () => {
    const resolved = resolveProviders(
      {
        ...prod,
        ANALYTICS_PROVIDERS: "all",
        NEXT_PUBLIC_CLARITY_PROJECT_ID: "abcd1234",
        NEXT_PUBLIC_PLAUSIBLE_DOMAIN: "daftar.example",
      },
      "daftar.example",
    );
    assert.deepEqual(resolved.active, ["builtin", "clarity", "plausible"]);
    assert.equal(resolved.warnings.length, 0);
  });

  it("skips a listed provider that is missing credentials", () => {
    const resolved = resolveProviders({ ...prod, ANALYTICS_PROVIDERS: "builtin,clarity" }, "daftar.example");
    assert.deepEqual(resolved.active, ["builtin"]);
    assert.match(resolved.warnings.join(" "), /Clarity was listed/);
  });

  it("warns and ignores unknown names", () => {
    const resolved = resolveProviders({ ...prod, ANALYTICS_PROVIDERS: "builtin,hotjar" }, "daftar.example");
    assert.deepEqual(resolved.active, ["builtin"]);
    assert.match(resolved.warnings.join(" "), /hotjar/);
  });

  it("skips vercel when the host is not Vercel", () => {
    const resolved = resolveProviders({ ...prod, ANALYTICS_PROVIDERS: "vercel" }, "daftar.example");
    assert.deepEqual(resolved.active, []);
    assert.match(resolved.warnings.join(" "), /not Vercel/);
  });

  it("enables vercel on Vercel", () => {
    const resolved = resolveProviders({ ...prod, ANALYTICS_PROVIDERS: "vercel", VERCEL: "1" }, "daftar.example");
    assert.deepEqual(resolved.active, ["vercel"]);
  });

  it("rejects invalid provider ids", () => {
    const resolved = resolveProviders(
      {
        ...prod,
        ANALYTICS_PROVIDERS: "clarity,umami",
        NEXT_PUBLIC_CLARITY_PROJECT_ID: "no spaces",
        NEXT_PUBLIC_UMAMI_WEBSITE_ID: "not-a-uuid",
        NEXT_PUBLIC_UMAMI_SCRIPT_URL: "http://umami.example/script.js",
      },
      "daftar.example",
    );
    assert.deepEqual(resolved.active, []);
    assert.match(resolved.warnings.join(" "), /invalid/);
  });

  it("blocks localhost while disable-in-dev stays on", () => {
    const resolved = resolveProviders({ NODE_ENV: "production" }, "127.0.0.1");
    assert.equal(resolved.blockedByDev, true);
    assert.deepEqual(resolved.active, []);
  });

  it("does not enable a provider just because credentials exist", () => {
    const resolved = resolveProviders({ ...prod, NEXT_PUBLIC_CLARITY_PROJECT_ID: "abcd1234" }, "daftar.example");
    assert.deepEqual(resolved.active, ["builtin"]);
    assert.equal(resolved.clarityId, null);
  });

  it("reads the public mirror when the server name is unset", () => {
    const resolved = resolveProviders({ ...prod, NEXT_PUBLIC_ANALYTICS_PROVIDERS: " None " }, "daftar.example");
    assert.deepEqual(resolved.active, []);
    assert.equal(resolved.builtin, false);
  });

  it("keeps DNT respect on by default", () => {
    const resolved = resolveProviders(prod, "daftar.example");
    assert.equal(resolved.respectDnt, true);
    assert.equal(resolveProviders({ ...prod, ANALYTICS_RESPECT_DNT: "0" }, "daftar.example").respectDnt, false);
  });

  it("adds CSP hosts only for enabled providers", () => {
    const builtin = resolveProviders(prod, "daftar.example");
    const clarity = resolveProviders(
      { ...prod, ANALYTICS_PROVIDERS: "clarity", NEXT_PUBLIC_CLARITY_PROJECT_ID: "abcd1234" },
      "daftar.example",
    );
    assert.equal(contentSecurityPolicy(builtin).includes("clarity.ms"), false);
    assert.equal(contentSecurityPolicy(clarity).includes("https://www.clarity.ms"), true);
  });
});
