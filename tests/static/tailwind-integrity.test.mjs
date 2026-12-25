import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Static Suite: Tailwind Production CSS Integrity", async (t) => {
  await t.test("tailwind.config.ts scans src/lib and src/context", () => {
    const config = fs.readFileSync(path.resolve(process.cwd(), "tailwind.config.ts"), "utf8");
    assert.match(config, /src\/lib\//, "tailwind.config.ts must include ./src/lib/**");
    assert.match(config, /src\/context\//, "tailwind.config.ts must include ./src/context/**");
  });

  await t.test("cute-cards.ts classes are present in built .next/static/css/*.css", () => {
    const cssDir = path.resolve(process.cwd(), ".next/static/css");
    assert.ok(fs.existsSync(cssDir), ".next/static/css must exist (run npm run build first)");
    const cssFiles = fs.readdirSync(cssDir).filter((f) => f.endsWith(".css"));
    assert.ok(cssFiles.length > 0, "Expected at least one CSS bundle in .next/static/css");
    const combinedCss = cssFiles.map((f) => fs.readFileSync(path.join(cssDir, f), "utf8")).join("\n");

    const cuteCards = fs.readFileSync(path.resolve(process.cwd(), "src/lib/cute-cards.ts"), "utf8");
    const classMatches = new Set(
      [...cuteCards.matchAll(/(?:bg|text|border|from|via|to|ring)-[a-z]+-\d{2,3}/g)].map((m) => m[0])
    );
    assert.ok(classMatches.size > 0, "Expected Tailwind classes in cute-cards.ts");

    const missing = [];
    for (const cls of classMatches) {
      if (!combinedCss.includes(cls)) {
        missing.push(cls);
      }
    }
    assert.deepEqual(missing, [], `Purged cute-cards.ts classes missing from production CSS: ${missing.join(", ")}`);
  });

  await t.test("No invalid Tailwind v4 or deleted custom CSS classes in src/", () => {
    const srcDir = path.resolve(process.cwd(), "src");
    const invalidRe = /\b(shadow-xs|shadow-2xs|backdrop-blur-xs|p-4\.5|p-5\.5|subtle-hover|surface-modern|baki-acrylic|logo-3d|perspective-600|preserve-3d|animate-in|zoom-in-95)\b/g;
    const findings = [];

    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx)$/.test(entry.name)) {
          const content = fs.readFileSync(full, "utf8");
          const hits = content.match(invalidRe);
          if (hits && hits.length > 0) {
            findings.push(`${path.relative(process.cwd(), full)}: ${[...new Set(hits)].join(", ")}`);
          }
        }
      }
    };

    walk(srcDir);
    assert.deepEqual(findings, [], `Found invalid Tailwind v4/deleted CSS classes:\n${findings.join("\n")}`);
  });
});
