import { execSync } from "node:child_process";

console.log("=======================================================");
console.log("🔍 STATIC CHECKS & CODE QUALITY SUITE");
console.log("=======================================================\n");

let failures = 0;

function runStep(name, cmd) {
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

// 1. Floor Guard (CONSTRAINTS.md diff enforcement)
const fgResult = runStep("Floor Guard (scripts/floor-guard.mjs)", "node scripts/floor-guard.mjs --base origin/main");
if (!fgResult.ok) console.log(fgResult.output);

// 2. TypeScript Type Check
const tsResult = runStep("TypeScript Compilation (tsc --noEmit)", "npx tsc --noEmit");
if (!tsResult.ok) console.log(tsResult.output);

// 3. ESLint Strict Check (0 errors, 0 warnings)
const lintResult = runStep("ESLint Strict (eslint src/ --max-warnings=0)", "npx eslint src/ --max-warnings=0");
if (!lintResult.ok) console.log(lintResult.output);

// 4. Secret Scan
const secretResult = runStep("Secret Scanner (tests/static/secrets-scan.mjs)", "npx tsx --test tests/static/secrets-scan.mjs");
if (!secretResult.ok) console.log(secretResult.output);

// 5. Security Headers
const headerResult = runStep("Security Headers Audit (tests/static/security-headers.test.mjs)", "npx tsx --test tests/static/security-headers.test.mjs");
if (!headerResult.ok) console.log(headerResult.output);

// 6. Internal Route Checker
const routeResult = runStep("Internal Route Integrity (tests/static/route-checker.test.mjs)", "npx tsx --test tests/static/route-checker.test.mjs");
if (!routeResult.ok) console.log(routeResult.output);

// 6b. Encoding & Mojibake Integrity
const encodingResult = runStep("Encoding Integrity (tests/static/encoding-integrity.test.mjs)", "npx tsx --test tests/static/encoding-integrity.test.mjs");
if (!encodingResult.ok) console.log(encodingResult.output);

// 7. Production NPM Audit (enabled strictly after Phase 1.1 upgrades)
if (process.env.SKIP_AUDIT !== "1") {
  const auditResult = runStep("Production Dependency Audit (npm audit)", "npm audit --omit=dev --audit-level=moderate");
  if (!auditResult.ok) console.log(auditResult.output);
}

console.log("\n=======================================================");
if (failures === 0) {
  console.log("🎉 ALL STATIC INTEGRITY CHECKS PASSED!");
  process.exit(0);
} else {
  console.error(`❌ ${failures} static check(s) failed.`);
  process.exit(1);
}
