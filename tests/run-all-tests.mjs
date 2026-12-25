import { execSync } from "node:child_process";

console.log("==================================================================");
console.log("🚀 HAJATKITA AUTOMATED COMPREHENSIVE TEST SUITE");
console.log("==================================================================\n");

const startTime = Date.now();
const results = [];

function runSuite(name, cmd) {
  console.log(`\n▶️  [RUNNING] ${name}...`);
  console.log(`   Command: ${cmd}`);
  const sStart = Date.now();
  try {
    execSync(cmd, { encoding: "utf8", stdio: ["inherit", "inherit", "inherit"] });
    const sDur = ((Date.now() - sStart) / 1000).toFixed(1);
    console.log(`✅ [PASSED] ${name} (${sDur}s)`);
    results.push({ name, status: "PASSED", duration: `${sDur}s` });
    return true;
  } catch {
    const sDur = ((Date.now() - sStart) / 1000).toFixed(1);
    console.error(`❌ [FAILED] ${name} (${sDur}s)`);
    results.push({ name, status: "FAILED", duration: `${sDur}s` });
    return false;
  }
}

const unitPassed = runSuite(
  "1. Unit Suite (Token, Merge, Validation, Partner, SyncHash, Env)",
  "npm run test:unit"
);

const staticPassed = runSuite(
  "2. Static Suite (FloorGuard, TypeCheck, ESLint, Secrets, Headers, Routes, Audit)",
  "npm run test:static"
);

const apiPassed = runSuite(
  "3. API & Postgres Integration Suite",
  "npm run test:api"
);

const e2ePassed = runSuite(
  "4. E2E Suite (Playwright Production Build)",
  "npm run test:e2e"
);

const totalDuration = ((Date.now() - startTime) / 1000).toFixed(1);

console.log("\n==================================================================");
console.log("📊 SUITE EXECUTION SUMMARY");
console.log("==================================================================");
for (const r of results) {
  const icon = r.status === "PASSED" ? "✅" : "❌";
  console.log(`  ${icon} ${r.name.padEnd(56)} : ${r.status} (${r.duration})`);
}
console.log(`\nTotal Elapsed Time: ${totalDuration}s`);
console.log("==================================================================");

if (unitPassed && staticPassed && apiPassed && e2ePassed) {
  console.log("🎉 ALL AUTOMATED SUITES COMPLETED SUCCESSFULLY!");
  process.exit(0);
} else {
  console.error("⚠️ Some suites encountered failures. Review logs above.");
  process.exit(1);
}
