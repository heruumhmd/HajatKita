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

  await t.test("All 13 workspace pages use PageHeader with zero raw modals, zero gradients, and zero narrow max-w-4xl", () => {
    const workspacePages = [
      "account",
      "activity",
      "administration",
      "alignment",
      "budget",
      "ceremony",
      "guests",
      "moments",
      "post-wedding",
      "rundown",
      "savings",
      "seserahan",
      "timeline",
      "vendors",
    ];
    const missingPageHeader = [];
    const rawModals = [];
    const gradients = [];
    const narrowWrappers = [];

    for (const slug of workspacePages) {
      const full = path.resolve(process.cwd(), "src/app", slug, "page.tsx");
      const content = fs.readFileSync(full, "utf8");
      if (!content.includes("<PageHeader")) missingPageHeader.push(slug);
      if (/fixed\s+inset-0/.test(content)) rawModals.push(slug);
      if (/bg-gradient-to-/.test(content)) gradients.push(slug);
      if (/\bmax-w-4xl\b/.test(content)) narrowWrappers.push(slug);
    }

    const savingsDir = path.resolve(process.cwd(), "src/components/savings");
    for (const entry of fs.readdirSync(savingsDir)) {
      if (!entry.endsWith(".tsx")) continue;
      const content = fs.readFileSync(path.join(savingsDir, entry), "utf8");
      if (/fixed\s+inset-0/.test(content)) rawModals.push(`savings/${entry}`);
      if (/bg-gradient-to-/.test(content)) gradients.push(`savings/${entry}`);
    }

    const modalDir = path.resolve(process.cwd(), "src/components/modal");
    for (const entry of fs.readdirSync(modalDir)) {
      if (!entry.endsWith(".tsx")) continue;
      const content = fs.readFileSync(path.join(modalDir, entry), "utf8");
      if (/bg-gradient-to-/.test(content)) gradients.push(`modal/${entry}`);
      if (/\b(?:bg|text|border)-slate-\d{2,3}\b/.test(content)) {
        gradients.push(`modal/${entry} (off-palette slate)`);
      }
    }

    for (const idxRoute of ["invitation", "registry"]) {
      const idxPath = path.resolve(process.cwd(), "src/app", idxRoute, "page.tsx");
      const content = fs.readFileSync(idxPath, "utf8");
      if (/\b(?:bg|text|border)-slate-\d{2,3}\b/.test(content)) {
        gradients.push(`${idxRoute}/page.tsx (off-palette slate)`);
      }
    }

    assert.deepEqual(missingPageHeader, [], `Pages missing <PageHeader>: ${missingPageHeader.join(", ")}`);
    assert.deepEqual(rawModals, [], `Pages/components with raw fixed inset-0 modal: ${rawModals.join(", ")}`);
    assert.deepEqual(gradients, [], `Workspace pages with legacy bg-gradient-to-*: ${gradients.join(", ")}`);
    assert.deepEqual(narrowWrappers, [], `Workspace pages with narrow max-w-4xl wrapper: ${narrowWrappers.join(", ")}`);
  });
});
