#!/usr/bin/env node
// floor-guard.mjs — diff-scoped enforcement of the CONSTRAINTS.md floor.
// Usage: node scripts/floor-guard.mjs [--base <ref>]   (default base: origin/main)
import { execFileSync } from "node:child_process";

const base = (() => {
  const i = process.argv.indexOf("--base");
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : "origin/main";
})();

const git = (args, { diffExit = false } = {}) => {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 20 * 1024 * 1024,
    });
  } catch (e) {
    return diffExit && e && e.status === 1 && typeof e.stdout === "string"
      ? e.stdout
      : null;
  }
};

const bail = (msg) => {
  console.error("floor-guard: " + msg);
  process.exit(2);
};

const top = git(["rev-parse", "--show-toplevel"])?.trim();
if (!top) bail("not inside a git work tree");
process.chdir(top);

const mergeBase = git(["merge-base", base, "HEAD"])?.trim();
if (!mergeBase) bail("no merge base against " + base);

const tracked = git(["diff", "--unified=0", mergeBase, "--"]);
if (tracked === null) bail("could not diff against " + mergeBase);

const untrackedFiles = git(["ls-files", "--others", "--exclude-standard"]);
if (untrackedFiles === null) bail("could not list untracked files");

const untracked = untrackedFiles
  .split("\n")
  .map((f) => f.trim())
  .filter(Boolean)
  .map((f) => {
    const d = git(["diff", "--no-index", "--unified=0", "/dev/null", f], {
      diffExit: true,
    });
    if (d === null) bail("could not diff untracked file " + f);
    return d;
  })
  .join("\n");

const diff = tracked + "\n" + untracked;

const added = [];
const removed = [];
const deleted = [];
const pathOf = (s) => s.replace(/^[ab]\//, "").replace(/\t$/, "");

let file = "";
let oldFile = "";
let inHeader = false;
let oldLine = 0;
let newLine = 0;

for (const line of diff.split("\n")) {
  if (line.startsWith("diff ")) {
    inHeader = true;
  } else if (line.startsWith("@@")) {
    inHeader = false;
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    if (m) {
      oldLine = Number(m[1]);
      newLine = Number(m[2]);
    }
  } else if (inHeader) {
    if (line.startsWith("--- ")) {
      oldFile = pathOf(line.slice(4));
    } else if (line.startsWith("+++ ")) {
      const newFile = pathOf(line.slice(4));
      file = newFile === "/dev/null" ? oldFile : newFile;
      if (newFile === "/dev/null") deleted.push(file);
    }
  } else if (line.startsWith("+")) {
    added.push({ file, line: newLine++, text: line.slice(1) });
  } else if (line.startsWith("-")) {
    removed.push({ file, oldPath: oldFile, line: oldLine++, text: line.slice(1) });
  } else if (line.startsWith(" ")) {
    oldLine++;
    newLine++;
  }
}

const findings = [];
const flag = (rule, where) => findings.push({ rule, where });
const at = (l) => `${l.file}:${l.line}`;
const atBase = (l) => `${l.oldPath}:${l.line} (removed)`;
const isTest = (f) => /\.(test|spec)\.|_test\.|test_/.test(f);
const isConstraints = (f) => /CONSTRAINTS\.md$/.test(f);
const isSelfOrDoc = (f) =>
  f.endsWith("scripts/floor-guard.mjs") ||
  f.endsWith("AGENTS.md") ||
  f.endsWith("CONSTRAINTS.md") ||
  f.endsWith("README.md") ||
  f.startsWith("tasks/");

const SUPPRESSIONS =
  /@ts-ignore|@ts-nocheck|@ts-expect-error|eslint-disable|biome-ignore|istanbul ignore|nosemgrep|gitleaks:allow/;
const STUBS =
  /throw new (Error|NotImplemented).*[Nn]ot implemented|catch\s*(\(\w*\))?\s*\{\s*\}|(?:\/\/|\/\*|\*+|#)\s*(?:TODO|FIXME)\b|\b(?:TODO|FIXME)\s*:/;
const SKIPS =
  /\.(skip|todo)\b|\btest\.fail\b|\bxit\(|\bxdescribe\(/;

for (const l of added) {
  if (isSelfOrDoc(l.file)) {
    if (isConstraints(l.file) && /^\| *(W|E)\d+ *\|/.test(l.text)) {
      flag("new-exception", at(l));
    }
    continue;
  }
  if (SUPPRESSIONS.test(l.text)) flag("silenced-checker", at(l));
  if (STUBS.test(l.text)) flag("unfinished-work", at(l));
  if (SKIPS.test(l.text)) flag("test-made-easier", at(l));
}

// Deleted test files are always flagged.
for (const f of deleted) {
  if (isTest(f)) flag("test-deleted", `${f} (file deleted)`);
}

// For modified test files, flag net assertion stripping (allows replacing weak assertions with stronger ones).
const ASSERT_RE = /\b(expect|assert|should)\b/;
const removedAssertByFile = new Map();
const addedAssertByFile = new Map();

for (const l of removed) {
  if (isTest(l.file) && !deleted.includes(l.file) && ASSERT_RE.test(l.text)) {
    removedAssertByFile.set(l.file, (removedAssertByFile.get(l.file) || 0) + 1);
  }
}
for (const l of added) {
  if (isTest(l.file) && ASSERT_RE.test(l.text)) {
    addedAssertByFile.set(l.file, (addedAssertByFile.get(l.file) || 0) + 1);
  }
}
for (const [f, remCount] of removedAssertByFile.entries()) {
  const addCount = addedAssertByFile.get(f) || 0;
  if (remCount > addCount) {
    flag("assertion-removed", `${f} (net -${remCount - addCount} assertion lines)`);
  }
}

// CONSTRAINTS.md threshold weakening check.
const ruleKey = (t) => {
  const s = t.trim();
  if (s.startsWith("|")) return s.split("|").map((c) => c.trim()).filter(Boolean)[0] ?? "";
  if (/^[-*] /.test(s)) return s.slice(2).split(":")[0].trim();
  return null;
};
const isException = (t) => /^\| *(W|E)\d+ *\|/.test(t.trim());
const MIN_BEFORE = /(>=|>|≥|at least|minimum|\bmin\b|no less than|not fall|not drop)\s*$/;
const MAX_BEFORE = /(<=|<|≤|at most|maximum|\bmax\b|no more than|under|below|not grow|not exceed)\s*$/;
const thresholds = (t) => {
  const out = [];
  const re = /\d+(?:\.\d+)?/g;
  let m;
  while ((m = re.exec(t))) {
    const before = t.slice(Math.max(0, m.index - 24), m.index).toLowerCase();
    const dir = MIN_BEFORE.test(before) ? "min" : MAX_BEFORE.test(before) ? "max" : null;
    out.push({ n: Number(m[0]), dir });
  }
  return out;
};

const removedRules = removed.filter((l) => isConstraints(l.file) && ruleKey(l.text) !== null);
const addedRules = added.filter((l) => isConstraints(l.file) && ruleKey(l.text) !== null);
for (const r of removedRules) {
  const a = addedRules.find((x) => ruleKey(x.text) === ruleKey(r.text));
  if (!a) {
    if (!isException(r.text)) flag("rule-removed", atBase(r));
    continue;
  }
  const before = thresholds(r.text);
  const after = thresholds(a.text);
  let verdict = null;
  for (const dir of ["min", "max", null]) {
    const was = before.filter((x) => x.dir === dir);
    const now = after.filter((x) => x.dir === dir);
    was.forEach((b, i) => {
      const n = now[i];
      if (verdict) return;
      if (!n) verdict = "threshold-removed";
      else if (n.n === b.n) return;
      else if (dir === "min" ? n.n < b.n : dir === "max" ? n.n > b.n : true) {
        verdict = dir ? "threshold-loosened" : "threshold-changed";
      }
    });
  }
  if (verdict) flag(verdict, `${atBase(r)} -> ${at(a)}`);
}

if (findings.length === 0) {
  console.log("floor-guard: clean");
  process.exit(0);
}
console.error(`floor-guard: ${findings.length} floor violation(s):`);
for (const f of findings) {
  console.error(`  [${f.rule}] ${f.where}`);
}
process.exit(1);
