import {
  allowOwnerLogin,
  clearOwnerCookie,
  ownerLoginEnabled,
  ownerSecretMatches,
  ownerSessionCookie,
  sameOriginWrite,
} from "@/lib/owner-session";
import { isRequestOwner, jsonError, privateJson } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return privateJson({
    owner: await isRequestOwner(request),
    login: ownerLoginEnabled(),
  });
}

export async function POST(request: Request) {
  if (!sameOriginWrite(request)) return jsonError("طلب غير مسموح.", 403);
  if (!ownerLoginEnabled()) return jsonError("دخول المالك غير مفعّل.", 404);
  if (!allowOwnerLogin()) return jsonError("محاولات كثيرة. انتظر دقيقة.", 429);
  const body = (await request.json().catch(() => ({}))) as { password?: string };
  if (!ownerSecretMatches(String(body.password ?? ""))) return jsonError("الرمز غير صحيح.", 403);
  const response = privateJson({ owner: true });
  response.headers.append("set-cookie", await ownerSessionCookie(request));
  return response;
}

export async function DELETE(request: Request) {
  if (!sameOriginWrite(request)) return jsonError("طلب غير مسموح.", 403);
  const response = privateJson({ owner: false });
  response.headers.append("set-cookie", clearOwnerCookie(request));
  return response;
}
