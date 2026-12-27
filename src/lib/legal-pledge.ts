import { migrateLegacyStorage } from "@/lib/storage-migrate";

export const LEGAL_PLEDGE_KEY = "daftar-legal-pledge";

export type LegalPledge = {
  signed: true;
  name: string;
  signedAt: string;
};

export function normalizePledgeName(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function isValidPledgeName(value: string): boolean {
  return normalizePledgeName(value).replace(/\s/g, "").length >= 2;
}

export function readLegalPledge(): LegalPledge | null {
  migrateLegacyStorage();
  try {
    const raw = window.localStorage.getItem(LEGAL_PLEDGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LegalPledge>;
    if (parsed.signed !== true || typeof parsed.name !== "string" || typeof parsed.signedAt !== "string") {
      return null;
    }
    const name = normalizePledgeName(parsed.name);
    if (!isValidPledgeName(name) || Number.isNaN(Date.parse(parsed.signedAt))) return null;
    return { signed: true, name, signedAt: parsed.signedAt };
  } catch {
    return null;
  }
}

export function writeLegalPledge(name: string): LegalPledge {
  const pledge: LegalPledge = {
    signed: true,
    name: normalizePledgeName(name),
    signedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(LEGAL_PLEDGE_KEY, JSON.stringify(pledge));
  return pledge;
}

export function formatPledgeDate(iso: string): string {
  return new Intl.DateTimeFormat("ar-EG", {
    timeZone: "Africa/Cairo",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}
