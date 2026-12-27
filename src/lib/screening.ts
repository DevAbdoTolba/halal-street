import { limits } from "./criteria";
import type { Methodology, Stock } from "./types";

export type Egx33Computed = {
  denominator: number | null;
  denominator_label_ar: string | null;
  debt_to_max_pct: number | null;
  cash_to_max_pct: number | null;
  debt_pass: boolean | null;
  cash_pass: boolean | null;
  income_pass: boolean | null;
  ratios_available: boolean;
  passes_ratio_tests: boolean | null;
};

function ratioVsMax(
  pctOfMarketCap: number | null,
  marketCap: number | null,
  assets: number | null,
): number | null {
  if (pctOfMarketCap == null || marketCap == null || assets == null || marketCap <= 0 || assets <= 0) {
    return null;
  }
  const amount = (pctOfMarketCap / 100) * marketCap;
  return (amount / Math.max(assets, marketCap)) * 100;
}

export function computeEgx33(stock: Stock): Egx33Computed {
  const marketCap = stock.financials.market_cap_egp;
  const assets = stock.financials.total_assets_egp;
  const debt = ratioVsMax(
    stock.aaoifi_ratios.interest_debt_to_market_cap_pct,
    marketCap,
    assets,
  );
  const cash = ratioVsMax(
    stock.aaoifi_ratios.cash_and_interest_bearing_to_market_cap_pct,
    marketCap,
    assets,
  );
  const income = stock.aaoifi_ratios.non_compliant_income_pct;
  const ratiosAvailable = debt != null || cash != null || income != null;
  const debtPass = debt == null ? null : debt <= limits.egx;
  const cashPass = cash == null ? null : cash <= limits.egx;
  const incomePass = income == null ? null : income <= limits.income;
  let passes: boolean | null = null;
  if (debtPass != null && cashPass != null && incomePass != null) {
    passes = debtPass && cashPass && incomePass;
  }
  const denominator =
    marketCap != null && assets != null ? Math.max(marketCap, assets) : null;
  const denominatorLabel =
    marketCap != null && assets != null
      ? assets >= marketCap
        ? "إجمالي الأصول"
        : "القيمة السوقية"
      : null;
  return {
    denominator,
    denominator_label_ar: denominatorLabel,
    debt_to_max_pct: debt,
    cash_to_max_pct: cash,
    debt_pass: debtPass,
    cash_pass: cashPass,
    income_pass: incomePass,
    ratios_available: ratiosAvailable,
    passes_ratio_tests: passes,
  };
}

export function aaoifiMarketCapBreach(stock: Stock): boolean {
  const debt = stock.aaoifi_ratios.interest_debt_to_market_cap_pct;
  const cash = stock.aaoifi_ratios.cash_and_interest_bearing_to_market_cap_pct;
  return (debt != null && debt > limits.capital) || (cash != null && cash > limits.capital);
}

export function egx33AssetTestPass(stock: Stock): boolean {
  const computed = computeEgx33(stock);
  return computed.debt_pass === true && computed.cash_pass === true;
}

export function methodologyCaption(methodology: Methodology): string {
  if (methodology === "egx33") {
    return "منهجية مؤشر EGX33: 33٪ من الأصول أو القيمة السوقية أيهما أكبر، مع بقاء عضوية المؤشر كما نُشرت.";
  }
  return "فحص دفتر المبني على AAOIFI يقارن الديون والنقد كلًّا على حدة بـ٣٠٪ من القيمة السوقية، والدخل غير المتوافق بـ٥٪ من الإيرادات. هامش المراجعة الخاص بدفتر يبدأ فوق ٢٧٪ و٤٪.";
}
