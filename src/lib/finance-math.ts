export const HIJRI_ZAKAT_RATE = 0.025;
export const GREGORIAN_ZAKAT_RATE = 0.02577;

export function zakatRate(calendar: "hijri" | "gregorian"): number {
  return calendar === "gregorian" ? GREGORIAN_ZAKAT_RATE : HIJRI_ZAKAT_RATE;
}

export function installmentForRate(principal: number, monthlyRate: number, months: number): number {
  if (monthlyRate === 0) return principal / months;
  const growth = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * growth) / (growth - 1);
}

export function solveMonthlyRate(principal: number, payment: number, months: number): number | null {
  if (!(principal > 0) || !(payment > 0) || !(months > 0) || !Number.isFinite(months)) return null;
  if (payment * months + 1e-8 < principal) return null;
  if (Math.abs(payment * months - principal) <= 1e-6) return 0;

  let low = 0;
  let high = 1;
  while (installmentForRate(principal, high, months) < payment && high < 16) high *= 2;
  if (installmentForRate(principal, high, months) < payment) return null;

  for (let i = 0; i < 80; i += 1) {
    const mid = (low + high) / 2;
    if (installmentForRate(principal, mid, months) > payment) high = mid;
    else low = mid;
  }
  return (low + high) / 2;
}

export function effectiveAnnualRate(monthlyRate: number): number {
  return Math.pow(1 + monthlyRate, 12) - 1;
}

export function flatAnnualRate(principal: number, totalPaid: number, months: number): number | null {
  if (!(principal > 0) || !(months > 0)) return null;
  return ((totalPaid - principal) / principal) * (12 / months);
}
