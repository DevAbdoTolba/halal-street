import { loadLibrary, normalizeItemId, saveProgress } from "@/lib/library-store";
import { ensureReady } from "@/lib/ready";
import { jsonError, ownerKey, privateJson, requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  return privateJson(await loadLibrary(ownerKey(identity)));
}

export async function PUT(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const body = (await request.json().catch(() => null)) as {
    item_id?: unknown;
    scroll_pct?: unknown;
    completed?: unknown;
  } | null;
  const itemId = normalizeItemId(body?.item_id);
  const scroll = typeof body?.scroll_pct === "number" ? body.scroll_pct : Number(body?.scroll_pct);
  if (!itemId || !Number.isFinite(scroll)) return jsonError("تقدم القراءة غير صالح", 400);
  const owner = ownerKey(identity);
  const error = await saveProgress(owner, itemId, scroll, body?.completed === true);
  if (error) return jsonError(error, 400);
  return privateJson(await loadLibrary(owner));
}
