import {snapshot} from "@/lib/valuations";
import {
  loadPortfolio,
  normalizeTicker,
  parseFinite,
  removeHolding,
  upsertHolding,
} from "@/lib/portfolio";
import { ensureReady } from "@/lib/ready";
import { jsonError, ownerKey, privateJson, requireViewer } from "@/lib/viewer";
import type { HoldingIntent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseIntent(value: unknown): HoldingIntent | null {
  if (value === "trading" || value === "long_term") return value;
  return null;
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const ticker = normalizeTicker(body?.ticker);
  const shares = parseFinite(body?.shares);
  const avg = parseFinite(body?.avg_buy_price);
  const intent = parseIntent(body?.intent ?? "long_term");
  const zakatableRaw = body?.zakatable_assets_egp;
  const zakatable =
    zakatableRaw == null || zakatableRaw === "" ? null : parseFinite(zakatableRaw);
  if (!ticker || shares == null || avg == null || !intent) {
    return jsonError("بيانات الحيازة غير مكتملة", 400);
  }
  if (zakatableRaw != null && zakatableRaw !== "" && zakatable == null) {
    return jsonError("قيمة الأصول الزكوية غير صالحة", 400);
  }
  const owner = ownerKey(identity);
  const error = await upsertHolding(owner, {
    ticker,
    shares,
    avg_buy_price: avg,
    intent,
    zakatable_assets_egp: zakatable,
  });
  if (error) return jsonError(error, 400);
  await snapshot(owner,"real","change");
  return privateJson(await loadPortfolio(owner));
}

export async function DELETE(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const ticker = normalizeTicker(new URL(request.url).searchParams.get("ticker"));
  if (!ticker) return jsonError("رمز السهم غير صالح", 400);
  const owner = ownerKey(identity);
  await removeHolding(owner, ticker);
  await snapshot(owner,"real","change");
  return privateJson(await loadPortfolio(owner));
}
