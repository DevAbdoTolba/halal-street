import {
  createLibraryNote,
  deleteLibraryNote,
  loadLibrary,
  normalizeItemId,
  updateLibraryNote,
} from "@/lib/library-store";
import { ensureReady } from "@/lib/ready";
import { jsonError, ownerKey, privateJson, requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const body = (await request.json().catch(() => null)) as { item_id?: unknown; body?: unknown } | null;
  if (typeof body?.body !== "string") return jsonError("الملاحظة غير صالحة", 400);
  const itemId = body.item_id == null || body.item_id === "" ? null : normalizeItemId(body.item_id);
  if (body.item_id != null && body.item_id !== "" && !itemId) return jsonError("مرجع الملاحظة غير صالح", 400);
  const owner = ownerKey(identity);
  const error = await createLibraryNote(owner, itemId, body.body);
  if (error) return jsonError(error, 400);
  return privateJson(await loadLibrary(owner));
}

export async function PUT(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const body = (await request.json().catch(() => null)) as { id?: unknown; body?: unknown } | null;
  if (typeof body?.id !== "string" || typeof body.body !== "string") return jsonError("الملاحظة غير صالحة", 400);
  const owner = ownerKey(identity);
  const error = await updateLibraryNote(owner, body.id, body.body);
  if (error) return jsonError(error, 400);
  return privateJson(await loadLibrary(owner));
}

export async function DELETE(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const owner = ownerKey(identity);
  await deleteLibraryNote(owner, id);
  return privateJson(await loadLibrary(owner));
}
