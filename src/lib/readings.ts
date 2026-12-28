// Verbatim excerpts in the language of the linked publication.
// Keep the journal's examples and projections separate from source text.
type Reading = { quote: string; source: string; url: string; lang: "ar" | "en" };
export const readings: Partial<Record<string, Reading>> = {
  emergency: {
    quote:
      "يعني أي طوارئ زي تصليحات في عربيتك، أو أي إجراءات طبية، أو حتى تغيير وظيفة مفاجئ، كل دي ظروف صعب التنبؤ بيها وسهل تأثر على استقرارنا المادي.",
    source: "ثاندر",
    url: "https://thndr.app/learn/ar/7-قواعد-أساسية-للاستثمار/",
    lang: "ar",
  },
  surplus: {
    quote: "اطرح إجمالي مصاريفك من إجمالي دخلك",
    source: "ثاندر",
    url: "https://thndr.app/learn/ar/كيف-تبدأ-وضع-الميزانية-والادخار/",
    lang: "ar",
  },
  inflation: {
    quote: "التضخم هو زيادة عامة في الأسعار تؤدي إلى انخفاض في القوة الشرائية للعملة.",
    source: "ثاندر",
    url: "https://thndr.app/learn/ar/glossary/التضخم/",
    lang: "ar",
  },
  share: {
    quote: "السهم هو جزء صغير من شركة، وده ممكن يتباع ويتشترى في البورصة.",
    source: "ثاندر",
    url: "https://thndr.app/learn/ar/أنواع-الاستثمارات-المختلفة/",
    lang: "ar",
  },
  diversify: {
    quote: "التنويع بيكون أفضل لما استثماراتك ما تتأثرش بنفس العوامل الاقتصادية.",
    source: "ثاندر",
    url: "https://thndr.app/learn/ar/ما-هو-التنويع؟/",
    lang: "ar",
  },
  profit: {
    quote: "Finally, income tax is deducted and you arrive at the bottom line: net profit or net losses.",
    source: "SEC",
    url: "https://www.sec.gov/about/reports-publications/investorpubsbegfinstmtguide",
    lang: "en",
  },
  "market-cap": {
    quote:
      "Market capitalization is the value of a corporation determined by multiplying the current public market price of one share of the corporation by the number of total outstanding shares.",
    source: "Investor.gov",
    url: "https://www.investor.gov/introduction-investing/investing-basics/glossary/market-capitalization",
    lang: "en",
  },
  pe: {
    quote: "The ratio is calculated by dividing the current stock price by the current earnings per share.",
    source: "Investor.gov",
    url: "https://www.investor.gov/introduction-investing/investing-basics/glossary/price-earnings-pe-ratio",
    lang: "en",
  },
  etf: {
    quote: "investors buy and sell ETF shares on national securities exchanges at market prices.",
    source: "Investor.gov",
    url: "https://www.investor.gov/introduction-investing/investing-basics/glossary/exchange-traded-fund-etf",
    lang: "en",
  },
  "spot-gold": {
    quote: "Gold must be traded on a spot (hand-to-hand) basis",
    source: "World Gold Council",
    url: "https://www.gold.org/gold-standards/shariah-gold",
    lang: "en",
  },
  compound: {
    quote:
      "Anytime you invest money in the stock market, you're giving it a chance to benefit from compounding.",
    source: "Fidelity",
    url: "https://www.fidelity.com/learning-center/trading-investing/compound-interest",
    lang: "en",
  },
  screen: {
    quote:
      "For example, under AAOIFI, both interest-bearing debt and interest-bearing assets can't exceed 30% of the company's market cap.",
    source: "Zoya",
    url: "https://help.zoya.finance/en/articles/4189798-how-does-zoya-screen-stocks-for-shariah-compliance",
    lang: "en",
  },
  fees: {
    quote:
      "These fees may seem small, but over time they can have a major impact on your investment portfolio.",
    source: "Investor.gov",
    url: "https://www.investor.gov/introduction-investing/getting-started/understanding-fees",
    lang: "en",
  },
};
