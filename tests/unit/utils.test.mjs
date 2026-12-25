import test from "node:test";
import assert from "node:assert/strict";
import { formatRupiah, formatShortRupiah, formatWhatsAppPhone } from "../../src/lib/utils.ts";

test("Utils Suite: Currency & WhatsApp Formatters", async (t) => {
  await t.test("formatRupiah handles NaN, Infinity, and negatives safely", () => {
    assert.match(formatRupiah(Number.NaN), /0/);
    assert.match(formatRupiah(Number.POSITIVE_INFINITY), /0/);
    assert.match(formatRupiah(-50000), /-.*50\.000/);
  });

  await t.test("formatShortRupiah handles NaN, Infinity, and negatives safely", () => {
    assert.equal(formatShortRupiah(Number.NaN), "Rp 0");
    assert.equal(formatShortRupiah(Number.POSITIVE_INFINITY), "Rp 0");
    assert.equal(formatShortRupiah(-2_500_000), "-Rp 2.5 Jt");
    assert.equal(formatShortRupiah(1_000_000_000), "Rp 1 M");
  });

  await t.test("formatWhatsAppPhone normalizes Indonesian numbers to 62 prefix", () => {
    assert.equal(formatWhatsAppPhone("0812-3456-7890"), "6281234567890");
    assert.equal(formatWhatsAppPhone("+62 812 3456 7890"), "6281234567890");
    assert.equal(formatWhatsAppPhone("81234567890"), "6281234567890");
    assert.equal(formatWhatsAppPhone(""), "");
  });
});
