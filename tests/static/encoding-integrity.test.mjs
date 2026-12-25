import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const MOJIBAKE_RE = /ðŸ|â€|â†|âœ|Ã©|Ã—|Â·|ï¸/;
const TEXT_EXT_RE = /\.(ts|tsx|js|mjs|css)$/;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (TEXT_EXT_RE.test(entry.name) && path.basename(full) !== "encoding-integrity.test.mjs") {
      out.push(full);
    }
  }
  return out;
}

test("Static Encoding Integrity: Zero UTF-8 BOM and Zero Mojibake", () => {
  const files = [...walk("src"), ...walk("tests")];
  const violations = [];

  for (const file of files) {
    const buf = fs.readFileSync(file);
    const hasBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
    const text = buf.toString("utf8");
    const match = text.match(MOJIBAKE_RE);
    if (hasBom || match) {
      violations.push(`${file}: ${hasBom ? "UTF8_BOM " : ""}${match ? `MOJIBAKE(${match[0]})` : ""}`.trim());
    }
  }

  assert.equal(
    violations.length,
    0,
    `Found encoding/mojibake violations:\n${violations.join("\n")}`
  );
});
