import test from "node:test";
import assert from "node:assert/strict";
import { escapeCsvCell, buildCsvDocument } from "../../src/lib/csv.ts";

test("CSV Suite: Formula Injection & RFC-4180 Safety", async (t) => {
  await t.test("Prefixes dangerous formula prefixes with single quote", () => {
    assert.equal(escapeCsvCell("=CMD|'/C calc'!A0"), `"'=CMD|'/C calc'!A0"`);
    assert.equal(escapeCsvCell("+1+1"), `"'+1+1"`);
    assert.equal(escapeCsvCell("-2+3"), `"'-2+3"`);
    assert.equal(escapeCsvCell("@SUM(1,2)"), `"'@SUM(1,2)"`);
    assert.equal(escapeCsvCell("\t=1+1"), `"'\t=1+1"`);
    assert.equal(escapeCsvCell("\r=1+1"), `"'\r=1+1"`);
  });

  await t.test("Preserves #, %, quotes and Unicode safely", () => {
    assert.equal(escapeCsvCell('Budi "VIP" #1 100%'), `"Budi ""VIP"" #1 100%"`);
  });

  await t.test("buildCsvDocument joins header and rows with CRLF", () => {
    const csv = buildCsvDocument(["Nama", "Catatan"], [["Ani", "=1+1"]]);
    assert.equal(csv, `"Nama","Catatan"\r\n"Ani","'=1+1"`);
  });
});
