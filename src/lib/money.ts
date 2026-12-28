// One limit for notebook entries, goals, plans and calculator inputs.
export const maxPiastres = 999_999_999_999;
export const maxEgp = maxPiastres / 100;
export const daysPerMonth = 30;
export const maxDailyEgp = Math.floor(maxPiastres / daysPerMonth) / 100;

export function parseMoney(input: string) {
  const normalized = input
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace("٫", ".")
    .replaceAll("٬", ",");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.replaceAll(",", "").split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return validMoney(amount) ? amount : null;
}

export function validMoney(amount: number) {
  return Number.isSafeInteger(amount) && amount >= 0 && amount <= maxPiastres;
}

export function validEgp(n: number) {
  return Number.isFinite(n) && n >= 0 && n <= maxEgp && Math.round(n * 100) / 100 === n;
}

export const piastres = (egp: number) => Math.round(egp * 100);

// Choose the same increment in either direction at a threshold, e.g. 9,900 → 10,000 → 9,900.
export function moneyStep(value: number, direction: 1 | -1) {
  const amount = piastres(value) - (direction === -1 ? 1 : 0);
  if (amount < 100) return 0.01;
  if (amount < 1000) return 0.1;
  if (amount < 10000) return 1;
  if (amount < 100000) return 10;
  if (amount < 1000000) return 100;
  if (amount < 10000000) return 1000;
  if (amount < 100000000) return 5000;
  return 10000;
}
