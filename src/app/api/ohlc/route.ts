import { cacheSymbolForRequest, getGoldSeries, getIndexSeries, getStockSeries } from "@/lib/ohlc";
import { listStocks } from "@/lib/ready";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requested = (url.searchParams.get("symbol") || "").trim().toUpperCase();
  if (!requested || requested.length > 16) return Response.json({ error: "الرمز مطلوب" }, { status: 400 });
  const stocks = await listStocks();
  const stock = stocks.find((item) => item.ticker === requested || item.yahoo_symbol === requested);
  const symbol = cacheSymbolForRequest(requested, stock?.yahoo_symbol);
  const allowed = new Set([
    "XAUUSD",
    "EGX30",
    "EGX33",
    "EGX70",
    "EGX100",
    ...stocks.map((item) => item.ticker),
    ...stocks.map((item) => item.yahoo_symbol || `${item.ticker}.CA`),
  ]);
  if (!allowed.has(requested) && !stock) return Response.json({ error: "الرمز غير مدرج" }, { status: 404 });
  try {
    if (symbol === "XAUUSD") return Response.json(await getGoldSeries());
    if (symbol.startsWith("EGX")) return Response.json(await getIndexSeries(symbol));
    const yahoo = stock?.yahoo_symbol || symbol;
    return Response.json(await getStockSeries(yahoo));
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "تعذر جلب السلسلة" }, { status: 502 });
  }
}
