import { sameOriginWrite } from "@/lib/owner-session";
import { claimManualRefresh, refreshPrices, getRefreshStatus } from "@/lib/refresh";
import { isRequestOwner, jsonError, ownerDenied, privateJson } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return privateJson(await getRefreshStatus());
}

export async function POST(request: Request) {
  if (!sameOriginWrite(request)) return jsonError("طلب غير مسموح.", 403);
  if (!(await isRequestOwner(request))) return ownerDenied();
  const allowed = await claimManualRefresh();
  if (!allowed) {
    return jsonError("التحديث اليدوي متاح مرة كل 15 دقيقة. الأسعار الحالية ما زالت معروضة.", 429);
  }
  try {
    const status = await refreshPrices("manual");
    return privateJson(status);
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "تعذر تحديث الأسعار", 500);
  }
}
