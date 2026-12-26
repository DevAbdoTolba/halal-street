export type IdentityFailure = { verified: false; reason: string };

export type VerifiedIdentity = {
  verified: true;
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  kind: "person" | "key";
  appVisibility: "private" | "team" | "public";
  teamId?: number;
  teamRole?: "admin" | "member" | "service";
  userId?: number;
  ownerUserId?: number;
  ownerTeamId?: number;
  stage: "production" | "preview";
  simulated: boolean;
  token: string;
};

export type IdentityResult = VerifiedIdentity | IdentityFailure;

export function getIdentity(request: Request): Promise<IdentityResult>;
export function requireIdentity(request: Request): Promise<VerifiedIdentity | Response>;
