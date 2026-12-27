import type { Stock } from "./types";

export const limits = { capital: 30, income: 5, egx: 33, review: 27, reviewIncome: 4 } as const;

// Daftar's conservative interpretation, including its own review margin.
export function screenRatios(debt: number | null, cash: number | null, income: number | null) {
  if ([debt, cash].some((r) => r != null && r > limits.capital) || (income != null && income > limits.income))
    return "haram";
  if (
    ![debt, cash, income].every(Number.isFinite) ||
    debt == null ||
    cash == null ||
    income == null ||
    debt > limits.review ||
    cash > limits.review ||
    income > limits.reviewIncome
  )
    return "doubtful";
  return "halal";
}

export function eligible(s: Stock) {
  if (s.shariah_status !== "halal" || !s.business_activity_compliant || s.boycott_flag !== false)
    return false;
  const r = s.aaoifi_ratios;
  return (
    s.sector_ar === "بنوك إسلامية" ||
    screenRatios(
      r.interest_debt_to_market_cap_pct,
      r.cash_and_interest_bearing_to_market_cap_pct,
      r.non_compliant_income_pct,
    ) === "halal"
  );
}
