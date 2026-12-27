import { cronSecretMatches } from "@/lib/owner-session";
import { runDueRefresh } from "@/lib/scheduler";
import { jsonError, privateJson } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function bearer(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  if (header.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  return request.headers.get("x-cron-secret")?.trim() ?? "";
}

export async function POST(request: Request) {
  if (!cronSecretMatches(bearer(request))) return jsonError("غير مصرح.", 401);
  try {
    return privateJson(await runDueRefresh());
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "تعذر تحديث الأسعار", 500);
  }
}
