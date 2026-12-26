import type { VerifiedIdentity } from "../../cursor/identity.js";

// Numeric Cursor user id of the app owner. Server-only; never sent to the browser.
const APP_OWNER_USER_ID = 573697426;

export function isAppOwner(identity: VerifiedIdentity): boolean {
  if (identity.kind === "person") return identity.userId === APP_OWNER_USER_ID;
  if (identity.kind === "key") return identity.ownerUserId === APP_OWNER_USER_ID;
  return false;
}
