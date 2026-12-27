import { requireIdentity, type VerifiedIdentity } from "../../cursor/identity.js";

export async function requireViewer(request: Request): Promise<VerifiedIdentity | Response> {
  return requireIdentity(request);
}

export function ownerKey(identity: VerifiedIdentity): string {
  const stage = identity.stage === "preview" ? "preview" : "production";
  return `${identity.sub}|${stage}`;
}

export function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status, headers: { "cache-control": "private, no-store" } });
}

export function privateJson(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "cache-control": "private, no-store" } });
}
