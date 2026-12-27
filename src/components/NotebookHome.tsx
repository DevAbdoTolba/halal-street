"use client";

import { formatEgp, formatNumber } from "@/lib/format";
import type { PortfolioPayload, Stock } from "@/lib/types";

type NotebookHomeProps = {
  stocks: Stock[];
  portfolio: PortfolioPayload;
  gold21: number;
  onSplit: () => void;
  onPortfolio: () => void;
  onStocks: () => void;
  onZakat: () => void;
  onPurify: () => void;
  onCharts: () => void;
  onGold: () => void;
  onPaper: () => void;
  onLibrary: () => void;
  onGlossary: () => void;
};

const ACTIONS: Array<{
  key: keyof Pick<
    NotebookHomeProps,
    "onSplit" | "onPortfolio" | "onStocks" | "onZakat" | "onPurify" | "onCharts" | "onGold" | "onPaper"
  >;
  label: string;
  hint: string;
}> = [
  { key: "onSplit", label: "قسّم الدخل", hint: "اكتب الراتب والمصروف. الفائض يتقسم." },
  { key: "onPortfolio", label: "المحفظة", hint: "الأسهم اللي عندك، والقيمة، والتطهير." },
  { key: "onStocks", label: "افحص سهم", hint: "حلال، مشتبه، أو حرام. من غير توصية." },
  { key: "onZakat", label: "الزكاة", hint: "احسب من الأرقام اللي عندك." },
  { key: "onPurify", label: "التطهير", hint: "نصيب الدخل غير المتوافق." },
  { key: "onCharts", label: "الرسوم", hint: "سعر مؤجل، مش بث مباشر." },
  { key: "onGold", label: "الذهب", hint: "السعر للمتابعة. الحيازة الحلال قبض يد بيد." },
  { key: "onPaper", label: "تداول تدريبي", hint: "فلوس افتراضية. مفيش تداول حقيقي." },
];

export function NotebookHome({
  stocks,
  portfolio,
  gold21,
  onSplit,
  onPortfolio,
  onStocks,
  onZakat,
  onPurify,
  onCharts,
  onGold,
  onPaper,
  onLibrary,
  onGlossary,
}: NotebookHomeProps) {
  const byTicker = new Map(stocks.map((stock) => [stock.ticker, stock]));
  let knownValue = 0;
  let missingPrice = false;
  for (const holding of portfolio.holdings) {
    const price = byTicker.get(holding.ticker)?.financials.price_egp ?? null;
    if (price == null) missingPrice = true;
    else knownValue += holding.shares * price;
  }
  const handlers = { onSplit, onPortfolio, onStocks, onZakat, onPurify, onCharts, onGold, onPaper };

  return (
    <section className="notebook">
      <div className="page-head">
        <div>
          <p className="eyebrow">دفتر</p>
          <h1>دفترك</h1>
        </div>
      </div>
      <p className="lede">قسّم دخلك. تابع فلوسك. افحص السهم قبل ما تشتري.</p>

      <div className="notebook-strip">
        <div>
          <span>المحفظة</span>
          <strong>
            {portfolio.holdings.length === 0
              ? "فاضية"
              : missingPrice && knownValue === 0
                ? "غير متاح"
                : formatEgp(knownValue)}
          </strong>
          <small>
            {portfolio.holdings.length === 0
              ? "ضيف سهم من المحفظة."
              : `${formatNumber(portfolio.holdings.length, 0)} سهم`}
            {missingPrice && portfolio.holdings.length > 0 ? " · سعر ناقص مش داخل في المجموع" : ""}
          </small>
        </div>
        <div>
          <span>المتابعة</span>
          <strong>{formatNumber(portfolio.watchlist.length, 0)}</strong>
          <small>سهم في القائمة</small>
        </div>
        <div>
          <span>ذهب عيار 21</span>
          <strong>{formatNumber(gold21)} ج.م</strong>
          <small>للجرام، من السعر الموثق</small>
        </div>
      </div>

      <div className="notebook-actions">
        {ACTIONS.map((action) => (
          <button key={action.key} className="notebook-action" type="button" onClick={handlers[action.key]}>
            <strong>{action.label}</strong>
            <span>{action.hint}</span>
          </button>
        ))}
      </div>

      <div className="notebook-learn">
        <p>لو احتجت شرح:</p>
        <button className="quiet" type="button" onClick={onLibrary}>
          المكتبة
        </button>
        <button className="quiet" type="button" onClick={onGlossary}>
          القاموس
        </button>
      </div>
    </section>
  );
}
