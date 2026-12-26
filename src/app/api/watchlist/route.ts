import { addWatch, loadPortfolio, normalizeTicker, removeWatch } from "@/lib/portfolio";
import { ensureReady } from "@/lib/ready";
import { jsonError, ownerKey, privateJson, requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const body = (await request.json().catch(() => null)) as { ticker?: unknown } | null;
  const ticker = normalizeTicker(body?.ticker);
  if (!ticker) return jsonError("رمز السهم غير صالح", 400);
  const owner = ownerKey(identity);
  const error = await addWatch(owner, ticker);
  if (error) return jsonError(error, 400);
  return privateJson(await loadPortfolio(owner));
}

export async function DELETE(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const ticker = normalizeTicker(new URL(request.url).searchParams.get("ticker"));
  if (!ticker) return jsonError("رمز السهم غير صالح", 400);
  const owner = ownerKey(identity);
  await removeWatch(owner, ticker);
  return privateJson(await loadPortfolio(owner));
}
