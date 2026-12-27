import { normalizeTicker, parseFinite } from "@/lib/portfolio";
import { loadPaper, resetPaper, tradePaper } from "@/lib/paper";
import { ensureReady } from "@/lib/ready";
import { jsonError, ownerKey, privateJson, requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  return privateJson(await loadPaper(ownerKey(identity)));
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    ticker?: unknown;
    side?: unknown;
    shares?: unknown;
    expectedPrice?: number;
  } | null;
  const owner = ownerKey(identity);
  if (body?.action === "reset") return privateJson(await resetPaper(owner));

  const ticker = normalizeTicker(body?.ticker);
  const shares = parseFinite(body?.shares);
  const side = body?.side === "sell" ? "sell" : body?.side === "buy" ? "buy" : null;
  if (!ticker || shares == null || !side) return jsonError("بيانات الصفقة غير مكتملة", 400);
  const error = await tradePaper(owner, ticker, side, shares, body?.expectedPrice);
  if (error) return jsonError(error, 400);
  return privateJson(await loadPaper(owner));
}
