import test from "node:test";
import assert from "node:assert/strict";
import { validateServerEnv, isHttpsRuntime } from "../../src/lib/env.ts";

test("Env Suite: Server Environment Validation", async (t) => {
  await t.test("Validates valid production env with >=32 char AUTH_SECRET", () => {
    const env = validateServerEnv({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/hajatkita_test",
      AUTH_SECRET: "a".repeat(32),
      AUTH_URL: "https://example.test",
    });
    assert.equal(env.NODE_ENV, "production");
    assert.equal(env.AUTH_SECRET?.length, 32);
  });

  await t.test("Rejects missing or short AUTH_SECRET in production", () => {
    assert.throws(
      () => validateServerEnv({ NODE_ENV: "production" }),
      /AUTH_SECRET must be at least 32 characters/i
    );
    assert.throws(
      () => validateServerEnv({ NODE_ENV: "production", AUTH_SECRET: "too-short" }),
      /AUTH_SECRET must be at least 32 characters/i
    );
  });

  await t.test("Accepts pglite:// in non-Vercel environments", () => {
    const prevVercel = process.env.VERCEL;
    delete process.env.VERCEL;
    try {
      const env = validateServerEnv({
        NODE_ENV: "test",
        DATABASE_URL: "pglite://memory",
      });
      assert.equal(env.DATABASE_URL, "pglite://memory");
    } finally {
      if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
    }
  });

  await t.test("Rejects unsupported DATABASE_URL protocol", () => {
    assert.throws(
      () => validateServerEnv({ DATABASE_URL: "mysql://localhost:3306/db" }),
      /DATABASE_URL must start with/i
    );
  });

  await t.test("isHttpsRuntime returns false for local http AUTH_URL", () => {
    const prevVercel = process.env.VERCEL;
    const prevAuthUrl = process.env.AUTH_URL;
    const prevNextAuthUrl = process.env.NEXTAUTH_URL;
    delete process.env.VERCEL;
    process.env.AUTH_URL = "http://localhost:3000";
    delete process.env.NEXTAUTH_URL;
    try {
      assert.equal(isHttpsRuntime(), false);
    } finally {
      if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
      if (prevAuthUrl !== undefined) process.env.AUTH_URL = prevAuthUrl;
      else delete process.env.AUTH_URL;
      if (prevNextAuthUrl !== undefined) process.env.NEXTAUTH_URL = prevNextAuthUrl;
      else delete process.env.NEXTAUTH_URL;
    }
  });
});
