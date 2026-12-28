import {readMastery,type Mastery} from "./challenges.ts";
import { freshJourney, readJourney, type Journey } from "./journey.ts";
// All amounts are integer piastres. Dates are Cairo calendar days, never UTC instants.
export type Entry = {
  id: string;
  day: string;
  amount: number;
  note: string;
};

export type Ledger = {
  version: 3;
  mastery: Mastery;
  journey: Journey;
  goal: { name: string; target: number } | null;
  entries: Entry[];
};

export const emptyLedger: Ledger = { version: 3, mastery:{}, journey: freshJourney, goal: null, entries: [] };
export const ledgerKey = "daftar-balances-v1";

export function cairoDay(date = new Date()) {
  return date.toLocaleDateString("sv-SE", { timeZone: "Africa/Cairo" });
}

export function displayDate(day: string, options: Intl.DateTimeFormatOptions) {
  return new Date(day + "T12:00:00Z").toLocaleDateString("ar-EG-u-nu-latn", {
    timeZone: "Africa/Cairo", ...options,
  });
}

export function parseMoney(input: string) {
  const normalized = input.trim()
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 1776))
    .replace("٫", ".").replaceAll("٬", ",");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.replaceAll(",", "").split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return validMoney(amount) ? amount : null;
}

function validMoney(amount: number) {
  return Number.isSafeInteger(amount) && amount >= 0 && amount < 1e12;
}

export function validDay(day: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > today || day < "1900-01-01") return false;
  const date = new Date(day + "T12:00:00Z");
  return Number.isFinite(date.valueOf()) && cairoDay(date) === day;
}

// New entries go first. A stable sort preserves their order for same-day check-ins.
export function byDay(entries: Entry[]) {
  return [...entries].sort((a, b) => b.day.localeCompare(a.day));
}

export function progress({ entries, goal }: Ledger) {
  const [latest, previous, earlier] = entries;
  return {
    change: previous ? latest.amount - previous.amount : null,
    suggestGoal: !goal && !!earlier && latest.amount > previous.amount && previous.amount > earlier.amount,
    remaining: goal && latest ? Math.max(0, goal.target - latest.amount) : null,
  };
}

export function readLedger(raw: string, today: string): Ledger {
  const data = JSON.parse(raw);
  if (![1, 2, 3].includes(data?.version) || !Array.isArray(data.entries)) throw new Error("Invalid notebook");
  const { goal } = data;
  if (goal !== null && (!validMoney(goal?.target) || !goal.target ||
    typeof goal.name !== "string" || !goal.name.trim() || goal.name.length > 50)) throw new Error("Invalid goal");
  const ids = new Set<string>();
  const entries = data.entries.map(({ id, amount, day, note }: Entry) => {
    if (typeof id !== "string" || !id || ids.has(id) || !validMoney(amount) ||
      typeof day !== "string" || !validDay(day, today) || typeof note !== "string" || note.length > 200) {
      throw new Error("Invalid entry");
    }
    ids.add(id);
    return { id, amount, day, note };
  });
  return { version: 3, mastery:data.version===3?readMastery(data.mastery):{}, journey: data.version === 1 ? freshJourney : readJourney(data.journey), goal: goal && { name: goal.name, target: goal.target }, entries: byDay(entries) };
}
