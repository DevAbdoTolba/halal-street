import { daysPerMonth, maxDailyEgp, piastres, validEgp, validMoney } from "./money.ts";
// Plan amounts use piastres. Lesson controls use the units shown beside each control.
export type Plan = {
  cash: number;
  spending: number;
  income: number;
  months: number;
  saving: number;
  preserve: number;
  growth: number;
  opportunity: number;
};
export const example: Plan = {
  cash: 300000,
  spending: 450000,
  income: 600000,
  months: 1,
  saving: 150000,
  preserve: 0,
  growth: 0,
  opportunity: 0,
};

export const openingExample = { cash: 30_000, daily: 500 };

// Convert once, before multiplying. Calendar inputs are EGP, the saved budget uses piastres.
export function calendarAmounts(cash: number, daily: number) {
  if (!validEgp(cash) || !validEgp(daily) || daily <= 0 || daily > maxDailyEgp)
    throw Error("Invalid calendar");
  const available = piastres(cash);
  const cost = piastres(daily);
  return { cash: available, spending: cost * daysPerMonth, days: Math.floor(available / cost) };
}

export function calendarDemo(cash: number, daily: number): Plan {
  const amounts = calendarAmounts(cash, daily);
  const income = piastres(25_000);
  return {
    ...example,
    cash: amounts.cash,
    spending: amounts.spending,
    months: 3,
    income,
    saving: Math.max(0, income - amounts.spending),
  };
}

export const chapters = [
  { name: "درع الأمان", lessons: ["cover", "safety", "shock"] },
  { name: "حفظ القيمة", lessons: ["inflation", "gold"] },
  { name: "محرك الثروة", lessons: ["shop", "profits", "price", "screen", "invest", "future"] },
  { name: "صندوق الفرص", lessons: ["risk", "split"] },
] as const;
export type Lesson = (typeof chapters)[number]["lessons"][number];
export const order = chapters.flatMap((c) => [...c.lessons]);
export const titles: Record<Lesson, string> = {
  cover: "فلوسك تكفّيك كام يوم؟",
  safety: "احسب أول شهر أمان",
  shock: "لو حصل ظرف مفاجئ؟",
  inflation: "الجنيه هيشتري إيه بكرة؟",
  gold: "لو اشتريت دهب وبعته؟",
  shop: "امتلك حتّة من محل عصير",
  profits: "الأرباح بتروح فين؟",
  price: "إيه اللي بيغيّر سعر السهم؟",
  screen: "إزاي نفحص السهم؟",
  invest: "قبل أول أمر شراء",
  future: "فلوسك بعد سنين",
  risk: "لو السهم خسر؟",
  split: "قسّم الفائض على الأظرف",
};
export function isLesson(id: unknown): id is Lesson {
  return order.some((item) => item === id);
}
export type Journey = {
  plan: Plan | null;
  done: Lesson[];
  active: Lesson | null;
  skipped: Lesson[];
  scenarios: Partial<Record<Lesson, Record<string, number>>>;
  alex: boolean;
};
export const freshJourney: Journey = {
  plan: null,
  done: [],
  skipped: [],
  active: null,
  scenarios: {},
  alex: false,
};
export function readJourney(value: Journey): Journey {
  const { plan, done, active, skipped, scenarios, alex } = value;
  if (
    (active !== null && !isLesson(active)) ||
    !Array.isArray(done) ||
    !done.every(isLesson) ||
    !Array.isArray(skipped) ||
    !skipped.every(isLesson) ||
    typeof alex !== "boolean" ||
    !scenarios ||
    typeof scenarios !== "object" ||
    Array.isArray(scenarios)
  )
    throw new Error("Invalid progress");
  for (const [id, fields] of Object.entries(scenarios)) {
    if (
      !isLesson(id) ||
      !fields ||
      typeof fields !== "object" ||
      Array.isArray(fields) ||
      Object.entries(fields).some(
        ([key, n]) => !/^[a-zA-Z]{1,24}$/.test(key) || !Number.isFinite(n) || Math.abs(n) > 1e12,
      )
    ) {
      throw new Error("Invalid scenario");
    }
  }
  const sample = scenarios.cover;
  if (sample) calendarAmounts(sample.cash, sample.daily);
  if (plan !== null) {
    const { cash, spending, income, months, saving, preserve, growth, opportunity } = plan;
    if (
      ![1, 3, 6, 9].includes(months) ||
      [cash, spending, income, saving, preserve, growth, opportunity].some((n) => !validMoney(n)) ||
      opportunity > 15 ||
      preserve + growth + opportunity > 100 ||
      saving > Math.max(0, income - spending)
    )
      throw new Error("Invalid budget");
  }
  return { plan, done: [...new Set(done)], active, skipped, scenarios, alex };
}

export function budget(plan: Plan, balance = plan.cash) {
  const cash = Math.min(balance, plan.cash);
  const net = plan.income - plan.spending;
  const gap = Math.max(0, plan.spending * plan.months - cash);
  const emergency = Math.min(gap, plan.saving, Math.max(0, net));
  const available = Math.max(0, net - emergency);
  const portion = (pct: number) => Math.floor((available * pct) / 100);
  const preserve = portion(plan.preserve),
    growth = portion(plan.growth),
    opportunity = portion(plan.opportunity);
  return {
    cash,
    net,
    gap,
    emergency,
    available,
    preserve,
    growth,
    opportunity,
    free: available - preserve - growth - opportunity,
    days: plan.spending ? Math.floor((cash * daysPerMonth) / plan.spending) : null,
    monthsLeft: gap === 0 ? 0 : emergency ? Math.ceil(gap / emergency) : null,
  };
}

export function recommend(j: Journey, balance?: number, hasGoal = false): Lesson {
  const plan = j.plan && budget(j.plan, balance);
  const priority: Lesson[] = [];
  if (j.active) priority.push(j.active);
  if (plan && plan.net <= 0) priority.push("shock");
  if (plan && !plan.gap) priority.push("inflation");
  if (!plan && balance != null) priority.push("safety");
  if (hasGoal && j.done.includes("shop")) priority.push("future");
  const choices = [...priority, ...order];
  return (
    choices.find((id) => !j.done.includes(id) && !j.skipped.includes(id)) ??
    order.find((id) => !j.done.includes(id)) ??
    (hasGoal ? "future" : "split")
  );
}

export function ownership(shares: number, sales: number, costs: number, payout: number) {
  const profit = sales - costs;
  const distributed = (Math.max(0, profit) * payout) / 100;
  return { profit, distributed, retained: profit - distributed, dividend: (distributed * shares) / 100 };
}

export function purchasingPower(amount: number, inflation: number, years: number) {
  return amount / Math.pow(1 + inflation / 100, years);
}

export function project(
  monthly: number,
  years: number,
  rate: number,
  inflation: number,
  spending: number,
  yieldPct: number,
) {
  const n = years * 12;
  const r = Math.pow(1 + rate / 100, 1 / 12) - 1;
  const factor = r === 0 ? n : Math.expm1(n * Math.log1p(r)) / r;
  const total = monthly * factor;
  const real = purchasingPower(total, inflation, years);
  const income = (real * yieldPct) / 1200;
  const needed =
    yieldPct > 0 && factor > 0
      ? (((spending * 1200) / yieldPct) * Math.pow(1 + inflation / 100, years)) / factor
      : null;
  return { total, paid: monthly * n, real, income, gap: Math.max(0, spending - income), needed };
}

export function lossScenario(amount: number, loss: number, share: number, otherLoss = 0) {
  return {
    concentrated: amount * (1 - loss / 100),
    mixed: amount * (1 - (loss * share) / 10000),
    diversified: amount * (1 - (loss * share + otherLoss * (100 - share)) / 10000),
    recovery: (100 * loss) / (100 - loss),
  };
}
