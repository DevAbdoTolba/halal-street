import { getStocksMeta } from "@/lib/ready";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const metadata = await getStocksMeta();
  return Response.json({ metadata });
}
