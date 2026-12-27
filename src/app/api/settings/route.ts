import { loadPortfolio, parseFinite, saveSettings } from "@/lib/portfolio";
import { ensureReady } from "@/lib/ready";
import { jsonError, ownerKey, privateJson, requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function optionalPositive(value: unknown): number | null | undefined {
  if (value == null || value === "") return null;
  const n = parseFinite(value);
  if (n == null) return undefined;
  return n;
}

export async function PUT(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const gold21 = optionalPositive(body?.gold_21k_egp);
  const gold24 = optionalPositive(body?.gold_24k_egp);
  const usd = optionalPositive(body?.usd_egp);
  if (gold21 === undefined || gold24 === undefined || usd === undefined) {
    return jsonError("إعدادات الأسعار غير صالحة", 400);
  }
  const owner = ownerKey(identity);
  const error = await saveSettings(owner, {
    gold_21k_egp: gold21,
    gold_24k_egp: gold24,
    usd_egp: usd,
  });
  if (error) return jsonError(error, 400);
  return privateJson(await loadPortfolio(owner));
}
