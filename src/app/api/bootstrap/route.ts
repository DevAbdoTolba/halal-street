import { getIdentity } from "../../../../cursor/identity.js";
import { isAppOwner } from "@/lib/owner";
import { getHistoryBundle, getStocksMeta, listStocks } from "@/lib/ready";
import { getRefreshStatus } from "@/lib/refresh";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await getIdentity(request);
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
      can_refresh: identity.verified && isAppOwner(identity),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
