export type KprHealthStatus = "BELUM_DIISI" | "SEHAT" | "WASPADA" | "RISIKO";

export interface KprCalculationInput {
  propertyPrice: number;
  downPaymentPercent: number;
  tenorYears: number;
  annualInterestRatePercent: number;
  monthlyIncome: number;
}

export interface KprCalculationResult {
  downPaymentAmount: number;
  loanAmount: number;
  monthlyInstallment: number;
  dsrPercent: number;
  healthStatus: KprHealthStatus;
}

export function calculateKpr(input: KprCalculationInput): KprCalculationResult {
  const price = Number.isFinite(input.propertyPrice) && input.propertyPrice > 0 ? input.propertyPrice : 0;
  const dpPct = Number.isFinite(input.downPaymentPercent)
    ? Math.min(100, Math.max(0, input.downPaymentPercent))
    : 0;
  const tenor = Number.isFinite(input.tenorYears) && input.tenorYears > 0 ? input.tenorYears : 1;
  const annualRate = Number.isFinite(input.annualInterestRatePercent) && input.annualInterestRatePercent >= 0
    ? Math.min(100, input.annualInterestRatePercent)
    : 0;
  const income = Number.isFinite(input.monthlyIncome) && input.monthlyIncome > 0 ? input.monthlyIncome : 0;

  const downPaymentAmount = Math.round(price * (dpPct / 100));
  const loanAmount = Math.max(0, price - downPaymentAmount);
  const months = Math.max(1, Math.round(tenor * 12));
  const monthlyRate = annualRate / 100 / 12;

  let monthlyInstallment = 0;
  if (loanAmount > 0) {
    if (monthlyRate === 0) {
      monthlyInstallment = Math.round(loanAmount / months);
    } else {
      const factor = Math.pow(1 + monthlyRate, months);
      if (Number.isFinite(factor) && factor > 1) {
        monthlyInstallment = Math.round((loanAmount * (monthlyRate * factor)) / (factor - 1));
      } else {
        monthlyInstallment = Math.round(loanAmount * monthlyRate);
      }
    }
  }

  if (income <= 0) {
    return {
      downPaymentAmount,
      loanAmount,
      monthlyInstallment,
      dsrPercent: 0,
      healthStatus: "BELUM_DIISI",
    };
  }

  const dsrPercent = Number(((monthlyInstallment / income) * 100).toFixed(1));
  const healthStatus: KprHealthStatus =
    dsrPercent <= 30 ? "SEHAT" : dsrPercent <= 40 ? "WASPADA" : "RISIKO";

  return {
    downPaymentAmount,
    loanAmount,
    monthlyInstallment,
    dsrPercent,
    healthStatus,
  };
}

export interface EducationCalculationInput {
  currentCost: number;
  yearsUntilNeeded: number;
  annualInflationPercent: number;
}

export interface EducationCalculationResult {
  futureCost: number;
  monthlySavingNeeded: number;
}

const MAX_SAFE_FUTURE_COST = 1_000_000_000_000_000; // Rp 1 Kuadriliun cap prevents Infinity

export function calculateEducationFund(input: EducationCalculationInput): EducationCalculationResult {
  const baseCost = Number.isFinite(input.currentCost) && input.currentCost > 0 ? input.currentCost : 0;
  const years = Number.isFinite(input.yearsUntilNeeded)
    ? Math.min(30, Math.max(0, input.yearsUntilNeeded))
    : 0;
  const inflation = Number.isFinite(input.annualInflationPercent)
    ? Math.min(50, Math.max(0, input.annualInflationPercent))
    : 0;

  const rawFuture = baseCost * Math.pow(1 + inflation / 100, years);
  const futureCost = Number.isFinite(rawFuture)
    ? Math.min(MAX_SAFE_FUTURE_COST, Math.round(rawFuture))
    : MAX_SAFE_FUTURE_COST;

  const months = Math.max(1, Math.round(years * 12));
  const monthlySavingNeeded = Math.round(futureCost / months);

  return { futureCost, monthlySavingNeeded };
}
