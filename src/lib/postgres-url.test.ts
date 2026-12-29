import { test } from "node:test";
import assert from "node:assert/strict";
import { postgresUrl } from "./postgres-url.ts";

test("a single Neon secret supplies a pooled web URI and a direct setup URI", () => {
  // Exercise percent-encoded user information without embedding a password.
  const input = "postgresql://example%40user@ep-abc-123-pooler.eu-central-1.aws.neon.tech/daftar?sslmode=require&channel_binding=require";
  const pooled = postgresUrl(input);
  assert.equal(pooled, input.replace("sslmode=require", "sslmode=verify-full"));
  const direct = postgresUrl(input, true);
  assert.equal(direct, pooled.replace("-pooler.", "."));
  assert.equal(postgresUrl(direct, true), direct);
});

test("local and non-Neon configurations stay intact and errors omit credentials", () => {
  assert.equal(postgresUrl(""), "");
  const other = "postgres://user@ep-external-pooler.example.net/app";
  assert.equal(postgresUrl(other, true), other);
  assert.throws(() => postgresUrl("not-a-connection-secret"), (error: Error) => !error.message.includes("secret"));
});
