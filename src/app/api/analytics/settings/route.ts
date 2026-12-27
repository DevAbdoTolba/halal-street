import { getSettings, saveSettings } from "@/lib/analytics";
import { sameOriginWrite } from "@/lib/owner-session";
import { isRequestOwner, jsonError, ownerDenied, privateJson } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await isRequestOwner(request))) return ownerDenied();
  return privateJson(await getSettings());
}

export async function PUT(request: Request) {
  if (!sameOriginWrite(request)) return jsonError("طلب غير مسموح.", 403);
  if (!(await isRequestOwner(request))) return ownerDenied();
  const body = (await request.json()) as { retentionDays?: number; skipOwner?: boolean };
  await saveSettings(Number(body.retentionDays ?? 90), body.skipOwner !== false);
  return privateJson(await getSettings());
}
