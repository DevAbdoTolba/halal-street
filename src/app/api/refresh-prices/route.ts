import { isAppOwner } from "@/lib/owner";
import { claimManualRefresh, refreshPrices, getRefreshStatus } from "@/lib/refresh";
import { jsonError, privateJson, requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  return privateJson(await getRefreshStatus());
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (!isAppOwner(identity)) return jsonError("تحديث الأسعار اليدوي متاح لصاحب الموقع فقط.", 403);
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
