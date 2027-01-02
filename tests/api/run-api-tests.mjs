import { execSync } from "child_process";
import { assertTestDatabase } from "../helpers/db-guard.ts";

console.log("=======================================================");
console.log("🌐 API SECURITY & INTEGRATION TEST SUITE");
console.log("=======================================================\n");

// Security Rule #2: Check database guard
assertTestDatabase();

// Ensure test PostgreSQL schema is migrated before any API route suite runs
if (process.env.DATABASE_URL) {
  const { ensureSchemaMigrations } = await import("../../src/db/migrate.ts");
  const { resetDbClientForTests } = await import("../../src/db/index.ts");
  await ensureSchemaMigrations();
  await resetDbClientForTests();
}

let failures = 0;

function runApiSuite(name, cmd) {
  process.stdout.write(`⏳ Running: ${name}... `);
  try {
    const out = execSync(cmd, { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
    console.log("✅ PASS");
    return { ok: true, output: out };
  } catch (err) {
    console.log("❌ FAIL");
    failures++;
    return { ok: false, output: (err.stdout || "") + "\n" + (err.stderr || "") };
  }
}

// 1. Auth Bypass & Privilege Escalation Tests
const bypassResult = runApiSuite(
  "Auth Bypass & Device Credential Protections",
  "npx tsx --test tests/api/auth-bypass.test.mjs"
);
if (!bypassResult.ok) console.log(bypassResult.output);

// 2. Auth Logout & CSRF Tests
const logoutResult = runApiSuite(
  "Logout CSRF & Cookie Lifecycle",
  "npx tsx --test tests/api/auth-logout.test.mjs"
);
if (!logoutResult.ok) console.log(logoutResult.output);

// 3. Auth Login & Device Switch Authentication Tests
const loginResult = runApiSuite(
  "Login Credentials, Workspace Token & Device Switch",
  "npx tsx --test tests/api/auth-login.test.mjs"
);
if (!loginResult.ok) console.log(loginResult.output);

// 3. Partner Unpair & Validation Tests
const unpairResult = runApiSuite(
  "Partner Unpair Authorization & UUID Validation",
  "npx tsx --test tests/api/unpair.test.mjs"
);
if (!unpairResult.ok) console.log(unpairResult.output);

// 4. Partner Pair Authorization, Rate Limiting & Validation Tests
const pairResult = runApiSuite(
  "Partner Pair Authorization, Rate Limiting & Validation",
  "npx tsx --test tests/api/pair.test.mjs"
);
if (!pairResult.ok) console.log(pairResult.output);

// 5. Real PostgreSQL Integration Suite (defaults to in-process PGlite locally, Postgres in CI)
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "pglite://memory";
}
const dbResult = runApiSuite(
  "Real PostgreSQL Integration Suite (Cross-Device, OCC, Pair/Unpair, Revocation)",
  "npx tsx --test tests/api/db-integration.test.mjs"
);
if (!dbResult.ok) console.log(dbResult.output);

// 6. Moments Guest Camera API & Quota/IDOR Integration Suite
const momentsResult = runApiSuite(
  "Moments Guest Camera (Quota 100/15, Delete Restore, IDOR, Host Auth)",
  "npx tsx --test tests/api/moments.test.mjs"
);
if (!momentsResult.ok) console.log(momentsResult.output);

// 7. Moments High-Concurrency (550+ Guests) & Edge-Case Integration Suite
const momentsEdgeResult = runApiSuite(
  "Moments Edge Cases (550 Concurrent Guests, Atomic Quota, Single-Flight OAuth, TTL, Idempotency)",
  "npx tsx --test tests/api/moments-edge-cases.test.mjs"
);
if (!momentsEdgeResult.ok) console.log(momentsEdgeResult.output);

// 8. Security Audit PoC Regression Suite (IDOR, Cross-Tenant Host Authz, Drive Binding, Rate-Limit/Stream Caps)
const secRegResult = runApiSuite(
  "Security Audit PoC Regressions (Unpair IDOR, Moments Host Authz, Drive File Binding, Stream Cap)",
  "npx tsx --test tests/api/security-audit-regressions.test.mjs"
);
if (!secRegResult.ok) console.log(secRegResult.output);

console.log("\n=======================================================");
if (failures === 0) {
  console.log("🎉 ALL API SECURITY SPECIFICATIONS PASSED!");
  process.exit(0);
} else {
  console.error(`❌ ${failures} API suite(s) failed.`);
  process.exit(1);
}
