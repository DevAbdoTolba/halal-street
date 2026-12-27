import { ownerLoginEnabled } from "@/lib/owner-session";
import { getHistoryBundle, getStocksMeta, listStocks } from "@/lib/ready";
import { getRefreshStatus } from "@/lib/refresh";
import { isRequestOwner } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const owner = await isRequestOwner(request);
  const [metadata, stocks, history, refresh] = await Promise.all([
    getStocksMeta(),
    listStocks(),
    getHistoryBundle(),
    getRefreshStatus(),
  ]);
  return Response.json(
    {
      metadata,
      stocks,
      history,
      refresh,
      can_refresh: owner,
      can_analytics: owner,
      owner_login: ownerLoginEnabled() && !owner,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
