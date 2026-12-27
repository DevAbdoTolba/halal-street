export type ShariahStatus = "halal" | "doubtful" | "haram";
export type HoldingIntent = "trading" | "long_term";
export type Methodology = "aaoifi" | "egx33";

export type AaoifiRatios = {
  interest_debt_to_market_cap_pct: number | null;
  interest_debt_to_assets_pct: number | null;
  cash_and_interest_bearing_to_market_cap_pct: number | null;
  non_compliant_income_pct: number | null;
  purification_ratio_pct: number | null;
  data_period: string;
};

export type Financials = {
  price_egp: number | null;
  change_pct: number | null;
  market_cap_egp: number | null;
  pe_ratio: number | null;
  pb_ratio: number | null;
  dividend_yield_pct: number | null;
  eps_egp: number | null;
  roe_pct: number | null;
  revenue_egp: number | null;
  net_income_egp: number | null;
  total_debt_egp: number | null;
  total_assets_egp: number | null;
  week_52_high: number | null;
  week_52_low: number | null;
};

export type Stock = {
  ticker: string;
  yahoo_symbol: string;
  name_ar: string;
  name_en: string;
  sector_ar: string;
  sector_en: string;
  in_egx33_shariah: boolean;
  shariah_status: ShariahStatus;
  shariah_reason_ar: string;
  business_activity_compliant: boolean;
  boycott_flag: boolean;
  aaoifi_ratios: AaoifiRatios;
  financials: Financials;
  usd_revenue_exporter: boolean;
  retirement_dividend_pick: boolean;
  valuation_summary_ar: string;
  data_notes: string[];
  sources: string[];
};

export type StocksFile = {
  metadata: {
    updated_at: string;
    price_session: string;
    source_notes: string[];
    egx33_review_note: string;
    gold_21k_egp_per_gram: number;
    gold_24k_egp_per_gram: number;
    usd_egp_rate: number;
    nisab_egp_85g_21k: number;
    screening_standard: string;
  };
  stocks: Stock[];
};

export type GrowthEgp = {
  EGAL_total_return: number;
  ORWE_total_return: number;
  ABUK_total_return: number;
  gold_usd_converted_to_egp: number;
  sp500_price_converted_to_egp: number;
};

export type GrowthUsd = {
  EGAL_total_return_usd: number;
  ORWE_total_return_usd: number;
  ABUK_total_return_usd: number;
  gold_usd: number;
  sp500_price_usd: number;
  sp500_total_return_usd: number;
};

export type HistoryPoint = {
  date: string;
  usd_egp: number;
  growth_10000_egp: GrowthEgp;
  growth_1000_usd: GrowthUsd;
  levels: Record<string, number>;
};

export type HistoryFile = {
  metadata: {
    updated_at: string;
    source: string;
    frequency: string;
    base: string;
    range: { start: string; end: string; monthly_points: number };
    method_notes: string[];
    summary: {
      period_start: string;
      period_end: string;
      years: number;
      ending_value_10000_egp: Record<string, number>;
      ending_value_1000_usd: Record<string, number>;
      cagr_pct_egp: Record<string, number>;
      cagr_pct_usd: Record<string, number>;
    };
  };
  annual_points: Array<{
    date: string;
    growth_10000_egp: GrowthEgp;
    growth_1000_usd: GrowthUsd;
  }>;
  monthly_points: HistoryPoint[];
};

export type Holding = {
  ticker: string;
  shares: number;
  avg_buy_price: number;
  intent: HoldingIntent;
  zakatable_assets_egp: number | null;
};

export type NoteRow = {
  ticker: string;
  body: string;
  updated_at: string;
};

export type UserSettings = {
  gold_21k_egp: number | null;
  gold_24k_egp: number | null;
  usd_egp: number | null;
};

export type PortfolioPayload = {
  watchlist: string[];
  holdings: Holding[];
  notes: NoteRow[];
  settings: UserSettings;
};
