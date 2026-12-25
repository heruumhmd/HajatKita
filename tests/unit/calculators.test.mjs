import test from "node:test";
import assert from "node:assert/strict";
import { calculateKpr, calculateEducationFund } from "../../src/lib/calculators.ts";

test("Calculators Suite: KPR & Education Edge Cases", async (t) => {
  await t.test("KPR supports 0% interest rate cleanly", () => {
    const res = calculateKpr({
      propertyPrice: 600_000_000,
      downPaymentPercent: 20,
      tenorYears: 10,
      annualInterestRatePercent: 0,
      monthlyIncome: 20_000_000,
    });
    assert.equal(res.loanAmount, 480_000_000);
    assert.equal(res.monthlyInstallment, 4_000_000);
    assert.equal(res.healthStatus, "SEHAT");
  });

  await t.test("KPR marks income <= 0 as BELUM_DIISI instead of SEHAT", () => {
    const res = calculateKpr({
      propertyPrice: 500_000_000,
      downPaymentPercent: 10,
      tenorYears: 15,
      annualInterestRatePercent: 7.25,
      monthlyIncome: 0,
    });
    assert.equal(res.healthStatus, "BELUM_DIISI");
    assert.equal(res.dsrPercent, 0);
  });

  await t.test("Education supports 0% inflation and never overflows to Infinity", () => {
    const zero = calculateEducationFund({
      currentCost: 120_000_000,
      yearsUntilNeeded: 10,
      annualInflationPercent: 0,
    });
    assert.equal(zero.futureCost, 120_000_000);
    assert.equal(zero.monthlySavingNeeded, 1_000_000);

    const extreme = calculateEducationFund({
      currentCost: 100_000_000,
      yearsUntilNeeded: 999,
      annualInflationPercent: 999,
    });
    assert.equal(Number.isFinite(extreme.futureCost), true);
    assert.equal(Number.isFinite(extreme.monthlySavingNeeded), true);
  });

  await t.test("KPR caps extreme interest rates and never returns NaN DSR or Infinity installment", () => {
    const res = calculateKpr({
      propertyPrice: 1_000_000_000,
      downPaymentPercent: 10,
      tenorYears: 30,
      annualInterestRatePercent: 5000,
      monthlyIncome: 20_000_000,
    });
    assert.equal(Number.isFinite(res.monthlyInstallment), true);
    assert.equal(Number.isFinite(res.dsrPercent), true);
  });
});
