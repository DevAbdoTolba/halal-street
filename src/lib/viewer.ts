import { getIdentity, type VerifiedIdentity } from "../../cursor/identity.js";
import { isAppOwner } from "@/lib/owner";
import { hasOwnerSession, ownerLoginEnabled } from "@/lib/owner-session";

export type AnonymousViewer = {
  verified: true;
  kind: "anonymous";
  sub: string;
  name: string;
  simulated: false;
  stage: "production";
};

export type AppViewer = VerifiedIdentity | AnonymousViewer;

const VISITOR = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function requireViewer(request: Request): Promise<AppViewer | Response> {
  const identity = await getIdentity(request);
  if (identity.verified) return identity;
  const visitor = request.headers.get("x-daftar-visitor") ?? "";
  if (!VISITOR.test(visitor)) return jsonError("تعذر فتح جلسة الزائر.", 401);
  return {
    verified: true,
    kind: "anonymous",
    sub: visitor,
    name: "زائر",
    simulated: false,
    stage: "production",
  };
}

export function ownerKey(identity: AppViewer): string {
  if (identity.kind === "anonymous") return `anon|${identity.sub}`;
  const stage = identity.stage === "preview" ? "preview" : "production";
  return `${identity.sub}|${stage}`;
}

export async function isRequestOwner(request: Request): Promise<boolean> {
  const identity = await getIdentity(request);
  if (identity.verified && isAppOwner(identity)) return true;
  return hasOwnerSession(request);
}

export function ownerDenied(): Response {
  return Response.json(
    {
      error: "هذه الصفحة لصاحب الدفتر فقط.",
      login: ownerLoginEnabled(),
    },
    { status: 403, headers: { "cache-control": "private, no-store" } },
  );
}

export function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status, headers: { "cache-control": "private, no-store" } });
}

export function privateJson(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "cache-control": "private, no-store" } });
}
