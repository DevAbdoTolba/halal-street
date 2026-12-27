import { getMarketBoard } from "@/lib/ohlc";
import { getStocksMeta, listStocks } from "@/lib/ready";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [board, stocks, metadata] = await Promise.all([getMarketBoard(), listStocks(), getStocksMeta()]);
  return Response.json({
    ...board,
    goldLocal: {
      gold_24k_egp_per_gram: metadata.gold_24k_egp_per_gram,
      gold_21k_egp_per_gram: metadata.gold_21k_egp_per_gram,
      usd_egp_rate: metadata.usd_egp_rate,
      price_session: metadata.price_session,
    },
    stocks: stocks.map((stock) => ({
      ticker: stock.ticker,
      name_ar: stock.name_ar,
      yahoo_symbol: stock.yahoo_symbol,
      price_egp: stock.financials.price_egp,
      shariah_status: stock.shariah_status,
    })),
  });
}
