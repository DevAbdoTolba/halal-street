import { getHistoryBundle } from "@/lib/ready";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const history = await getHistoryBundle();
  return Response.json(history);
}
