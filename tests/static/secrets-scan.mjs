import { execFileSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";

function assertGitGrepZeroMatches(pattern, pathspecs, label) {
  let matched = "";
  try {
    matched = execFileSync(
      "git",
      ["grep", "-n", "-E", pattern, "--", ...pathspecs],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
    );
  } catch (err) {
    if (err && typeof err === "object" && err.status === 1) {
      return;
    }
    throw new Error(`git grep failed unexpectedly for ${label} (status=${err?.status ?? "unknown"})`);
  }

  const locations = matched
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split(":").slice(0, 2).join(":"))
    .join(", ");
  assert.fail(`${label} matched forbidden pattern at: ${locations}`);
}

test("Static Suite: Secret Leak Scanner", async (t) => {
  await t.test("No active files contain raw Neon connection strings or private keys", () => {
    assertGitGrepZeroMatches(
      "(npg_[a-zA-Z0-9_-]{10,}|BEGIN PRIVATE KEY|neondb_owner:)",
      [".", ":!tests/static/secrets-scan.mjs"],
      "Secret scan"
    );
  });

  await t.test("No personal emails in tracked src/ or tests/", () => {
    assertGitGrepZeroMatches(
      "(nurulfathonahh|herum556)",
      ["src/", "tests/", ":!tests/static/secrets-scan.mjs"],
      "Personal email scan"
    );
  });
});
