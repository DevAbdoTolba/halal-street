import { loadPortfolio, normalizeTicker, upsertNote } from "@/lib/portfolio";
import { ensureReady } from "@/lib/ready";
import { jsonError, ownerKey, privateJson, requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const body = (await request.json().catch(() => null)) as { ticker?: unknown; body?: unknown } | null;
  const ticker = normalizeTicker(body?.ticker);
  if (!ticker || typeof body?.body !== "string") return jsonError("الملاحظة غير صالحة", 400);
  const owner = ownerKey(identity);
  const error = await upsertNote(owner, ticker, body.body);
  if (error) return jsonError(error, 400);
  return privateJson(await loadPortfolio(owner));
}
