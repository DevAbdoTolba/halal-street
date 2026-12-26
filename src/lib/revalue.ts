import type { ShariahStatus, Stock } from "./types";

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function scaleByMarketCap(
  baselinePct: number | null,
  baselineCap: number | null,
  nextCap: number | null,
): number | null {
  if (baselinePct == null || baselineCap == null || nextCap == null || baselineCap <= 0 || nextCap <= 0) {
    return baselinePct;
  }
  return round2((baselinePct * baselineCap) / nextCap);
}

export function reevaluateAaoifi(stock: Stock): { status: ShariahStatus; reason: string } {
  if (!stock.business_activity_compliant) {
    return { status: "haram", reason: stock.shariah_reason_ar };
  }
  if (stock.sector_ar === "بنوك إسلامية") {
    return { status: stock.shariah_status, reason: stock.shariah_reason_ar };
  }

  const debt = stock.aaoifi_ratios.interest_debt_to_market_cap_pct;
  const cash = stock.aaoifi_ratios.cash_and_interest_bearing_to_market_cap_pct;
  const income = stock.aaoifi_ratios.non_compliant_income_pct;
  const breaches: string[] = [];
  if (debt != null && debt > 30) breaches.push(`الديون/القيمة السوقية ${debt.toFixed(1)}% > 30%`);
  if (cash != null && cash > 30) breaches.push(`النقد والاستثمارات/القيمة السوقية ${cash.toFixed(1)}% > 30%`);
  if (income != null && income > 5) breaches.push(`دخل الفوائد/الإيرادات ${income.toFixed(1)}% > 5%`);

  if (breaches.length > 0) {
    return {
      status: "haram",
      reason: `حرام وفق معيار AAOIFI 21 بعد تحديث السعر: ${breaches.join("؛ ")}. النسب الحالية: الديون/القيمة السوقية ${fmt(debt)}، الديون/الأصول ${fmt(stock.aaoifi_ratios.interest_debt_to_assets_pct)}، النقد/القيمة السوقية ${fmt(cash)}، دخل الفوائد/الإيرادات ${fmt(income)}.`,
    };
  }

  if (debt == null || cash == null || income == null) {
    return {
      status: "doubtful",
      reason: `مشتبه فيه بعد تحديث السعر: إحدى نسب AAOIFI غير متاحة. الديون/القيمة السوقية ${fmt(debt)}، النقد/القيمة السوقية ${fmt(cash)}، دخل الفوائد/الإيرادات ${fmt(income)}.`,
    };
  }

  if (debt > 27 || cash > 27 || income > 4) {
    return {
      status: "doubtful",
      reason: `مشتبه فيه وفق معيار AAOIFI 21 بعد تحديث السعر: النسبة داخل المنطقة الرمادية دون تجاوز الحد. الديون/القيمة السوقية ${debt.toFixed(1)}%، النقد/القيمة السوقية ${cash.toFixed(1)}%، دخل الفوائد/الإيرادات ${income.toFixed(1)}%.`,
    };
  }

  return {
    status: "halal",
    reason: `حلال وفق معيار AAOIFI 21 بعد تحديث السعر: الديون/القيمة السوقية ${debt.toFixed(1)}%، النقد/القيمة السوقية ${cash.toFixed(1)}%، دخل الفوائد/الإيرادات ${income.toFixed(1)}%.`,
  };
}

function fmt(value: number | null): string {
  return value == null ? "غير متاح" : `${value.toFixed(1)}%`;
}

export function applyRefreshedPrice(
  baseline: Stock,
  current: Stock,
  price: number,
  previousClose: number | null,
): Stock {
  const basePrice = baseline.financials.price_egp;
  const baseCap = baseline.financials.market_cap_egp;
  const next: Stock = structuredClone(current);
  next.financials.price_egp = price;

  if (previousClose != null && previousClose > 0) {
    next.financials.change_pct = round2(((price - previousClose) / previousClose) * 100);
  }

  if (basePrice != null && basePrice > 0 && baseCap != null && baseCap > 0) {
    const shares = baseCap / basePrice;
    next.financials.market_cap_egp = Math.round(shares * price);
  }

  if (
    baseline.financials.pe_ratio != null &&
    baseline.financials.eps_egp != null &&
    baseline.financials.eps_egp !== 0
  ) {
    next.financials.pe_ratio = round2(price / baseline.financials.eps_egp);
  } else {
    next.financials.pe_ratio = baseline.financials.pe_ratio;
  }

  if (
    baseline.financials.pb_ratio != null &&
    baseline.financials.pb_ratio !== 0 &&
    basePrice != null &&
    basePrice > 0
  ) {
    const bookValuePerShare = basePrice / baseline.financials.pb_ratio;
    if (bookValuePerShare !== 0) {
      next.financials.pb_ratio = round2(price / bookValuePerShare);
    }
  } else {
    next.financials.pb_ratio = baseline.financials.pb_ratio;
  }

  if (baseline.financials.dividend_yield_pct != null && basePrice != null && basePrice > 0) {
    next.financials.dividend_yield_pct = round2(
      (baseline.financials.dividend_yield_pct * basePrice) / price,
    );
  }

  if (baseline.financials.week_52_high != null && price > baseline.financials.week_52_high) {
    next.financials.week_52_high = price;
  } else if (baseline.financials.week_52_high != null) {
    next.financials.week_52_high = Math.max(baseline.financials.week_52_high, current.financials.week_52_high ?? price);
  }
  if (baseline.financials.week_52_low != null && price < baseline.financials.week_52_low) {
    next.financials.week_52_low = price;
  } else if (baseline.financials.week_52_low != null) {
    next.financials.week_52_low = Math.min(baseline.financials.week_52_low, current.financials.week_52_low ?? price);
  }

  const nextCap = next.financials.market_cap_egp;
  next.aaoifi_ratios.interest_debt_to_market_cap_pct = scaleByMarketCap(
    baseline.aaoifi_ratios.interest_debt_to_market_cap_pct,
    baseCap,
    nextCap,
  );
  next.aaoifi_ratios.cash_and_interest_bearing_to_market_cap_pct = scaleByMarketCap(
    baseline.aaoifi_ratios.cash_and_interest_bearing_to_market_cap_pct,
    baseCap,
    nextCap,
  );
  next.aaoifi_ratios.interest_debt_to_assets_pct = baseline.aaoifi_ratios.interest_debt_to_assets_pct;
  next.aaoifi_ratios.non_compliant_income_pct = baseline.aaoifi_ratios.non_compliant_income_pct;
  next.aaoifi_ratios.purification_ratio_pct = baseline.aaoifi_ratios.purification_ratio_pct;

  const verdict = reevaluateAaoifi(next);
  if (verdict.status !== baseline.shariah_status) {
    next.shariah_status = verdict.status;
    next.shariah_reason_ar = verdict.reason;
  } else {
    next.shariah_status = baseline.shariah_status;
    next.shariah_reason_ar = baseline.shariah_reason_ar;
  }
  return next;
}
