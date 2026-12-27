import { getStock } from "@/lib/ready";
import { computeEgx33 } from "@/lib/screening";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ ticker: string }> },
) {
  const { ticker } = await context.params;
  const stock = await getStock(ticker);
  if (!stock) {
    return Response.json({ error: "السهم غير موجود" }, { status: 404 });
  }
  return Response.json({ stock, egx33: computeEgx33(stock) });
}
