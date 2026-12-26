import { listStocks } from "@/lib/ready";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const stocks = await listStocks();
  return Response.json({ count: stocks.length, stocks });
}
