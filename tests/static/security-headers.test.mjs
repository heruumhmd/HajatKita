import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Static Suite: Security Headers Audit (next.config.ts)", async (t) => {
  const configPath = path.resolve(process.cwd(), "next.config.ts");
  const configContent = fs.readFileSync(configPath, "utf8");

  await t.test("Verifies essential HTTP security headers are configured", () => {
    assert.match(configContent, /X-Frame-Options/i, "X-Frame-Options must be set");
    assert.match(configContent, /SAMEORIGIN|DENY/i, "X-Frame-Options must be SAMEORIGIN or DENY");
    assert.match(configContent, /X-Content-Type-Options/i, "X-Content-Type-Options must be set");
    assert.match(configContent, /nosniff/i, "X-Content-Type-Options must be nosniff");
    assert.match(configContent, /Referrer-Policy/i, "Referrer-Policy must be set");
    assert.match(configContent, /Permissions-Policy/i, "Permissions-Policy must be set");
    assert.match(configContent, /Strict-Transport-Security/i, "Strict-Transport-Security must be set");
  });

  await t.test("Content-Security-Policy (CSP) is enabled and forbids unsafe-eval", () => {
    const hasCSP = /Content-Security-Policy/i.test(configContent);
    assert.equal(hasCSP, true, "Content-Security-Policy header must be configured in next.config.ts");
    assert.doesNotMatch(configContent, /unsafe-eval/i, "CSP must NEVER allow 'unsafe-eval'");
  });
});
