import { getMarketNews } from "@/lib/news";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getMarketNews());
  } catch (error) {
    return Response.json(
      {
        items: [],
        source: "Google News RSS",
        fetchedAt: new Date().toISOString(),
        note: error instanceof Error ? error.message : "الأخبار غير متاحة الآن.",
      },
      { status: 200 },
    );
  }
}
