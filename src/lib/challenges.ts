import { validEgp } from "./money.ts";
import {
  chapters,
  order,
  ownership,
  lossScenario,
  purchasingPower,
  budget,
  example,
  type Lesson,
} from "./journey.ts";
import { limits, screenRatios } from "./criteria.ts";

export const storyNames: Record<Lesson, string> = {
  cover: "المرتب اتأخر",
  safety: "أول شهر أمان",
  shock: "الموتوسيكل باظ",
  inflation: "شنطة رمضان",
  gold: "دهب جدتي",
  shop: "عصير عم حسن",
  profits: "المحل كسب كام؟",
  price: "صاحبك عايز يبيع المحل",
  screen: "الشركة دي تنفع؟",
  invest: "أول أمر شراء",
  future: "التلاتة مليون",
  risk: "المصنع وقف",
  split: "أول مرتب",
};
export const ranks = ["برونزي", "فضي", "ذهبي"];
export const xp = [50, 75, 125];
export const levels = [
  "على أول الطريق",
  "ماسك مصروفك",
  "عامل حساب بكرة",
  "فاهم فلوسك",
  "عينك على السوق",
  "محلل صغير",
  "مخطّط مالي",
  "يا مدير يا مالي",
];
export const thresholds = [0, 100, 300, 600, 1000, 1600, 2300, 3250];
export type Tier = 0 | 1 | 2;
export const tiers: Tier[] = [0, 1, 2];
export type Mastery = Partial<Record<Lesson, { attempts: number[]; solved: number[] }>>;
export type Puzzle = {
  story: string;
  ask: string;
  unit: string;
  choices: number[];
  labels?: string[];
  hint: string;
  why: string;
  accept: (answer: number) => boolean;
  consequence?: (answer: number) => string;
};
const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
function problem(
  story: string,
  ask: string,
  unit: string,
  answer: number,
  choices: number[],
  hint: string,
  why: string,
  labels?: string[],
): Puzzle {
  return { story, ask, unit, choices, hint, why, labels, accept: (n) => n === answer };
}

// Whole months of spending. Prices change at the start of each new year.
export function runway(monthly: number, tier: Tier) {
  let left = tier === 2 ? 2500000 : 3000000;
  for (let i = 0; i < 180; i++) {
    const amount = monthly * (tier === 0 ? 1 : 1.1 ** Math.floor(i / 12));
    if (left + 1e-7 < amount) return i;
    left -= amount;
  }
  return 180;
}
export const allocations = ["كله في المصنع", "نصه في المصنع ونصه كاش", "نصه في المصنع ونصه في شركات تانية"];
export function factory(t: Tier, choice: number) {
  const loss = [40, 50, 60][t],
    other = [0, 10, 20][t];
  const r = lossScenario(10000, loss, 50, other);
  const remaining = [r.concentrated, r.mixed, r.diversified][choice];
  return { loss, other, remaining: Math.round(remaining), cash: choice === 1 ? 5000 : 0 };
}

export function puzzle(id: Lesson, t: Tier): Puzzle {
  const pick = <T>(a: T, b: T, c: T) => [a, b, c][t];
  switch (id) {
    case "cover": {
      const daily = 600,
        reserve = pick(0, 6200, 6200),
        cash = pick(12000, 18200, 17500);
      const days = budget({ ...example, cash: (cash - reserve) * 100, spending: daily * 3000 }).days!;
      return {
        ...problem(
          `المرتب اتأخّر. معاك ${fmt(cash)} جنيه. ${reserve ? "احجز " + fmt(reserve) + " للإيجار." : "الإيجار مدفوع."} باقي مصاريفك ${daily} جنيه في اليوم.`,
          "تقدر تعدّي كام يوم كامل؟",
          "يوم",
          days,
          pick([15, 20, 30], [25, 15, 20], [18, 19, 23]),
          reserve
            ? "اطرح الإيجار الأول. اقسم اللي فضل على مصروف اليوم وخد الأيام الكاملة بس."
            : "الإيجار مدفوع. اقسم المبلغ كله على مصروف اليوم.",
          `المتاح ${fmt(cash - reserve)} جنيه. يكفي ${days} يوم كامل.` +
            (cash - reserve - daily * days
              ? ` هيتبقّى ${fmt(cash - reserve - daily * days)} جنيه، أقل من مصروف يوم.`
              : ""),
        ),
        consequence: (n: number) =>
          !Number.isInteger(n)
            ? "اكتب عدد الأيام الكاملة بس."
            : n > days
              ? `هتحتاج ${fmt(n * daily - cash + reserve)} جنيه زيادة عشان تكمّل المدة دي.`
              : `لسه معاك ${fmt(cash - reserve - n * daily)} جنيه. يكفّوا يوم كمان؟`,
      };
    }
    case "safety": {
      const months = pick(1, 3, 6),
        saved = pick(9000, 27000, 18500);
      const gap = budget({ ...example, spending: 1200000, cash: saved * 100, months }).gap / 100;
      return problem(
        `ساكن مع زميلك ونصيبك من الأساسيات 12,000 جنيه شهريًا. محوّش ${fmt(saved)} لهدف ${months === 1 ? "شهر" : months + " شهور"} أمان.`,
        t === 2 ? "لو بتحوّش 4,000 كل شهر، محتاج كام شهر كامل عشان توصل؟" : "فاضلك كام على الهدف؟",
        t === 2 ? "شهر" : "ج.م",
        t === 2 ? Math.ceil(gap / 4000) : gap,
        pick([3000, 4000, 5000], [12000, 3000, 9000], [13, 14, 16]),
        "احسب مصروف المدة واطرح اللي حوّشته. أي جزء من شهر ادخار محتاج دفعة كمان.",
        `ناقصك ${fmt(gap)} جنيه.${t === 2 ? " بعد 13 دفعة لسه ناقص 1,500، فمحتاج دفعة كمان." : ""}`,
      );
    }
    case "shock": {
      const cost = pick(1200, 3400, 4800),
        cash = pick(3000, 2500, 3000);
      return problem(
        `إصلاح الموتوسيكل بـ ${fmt(cost)} جنيه، ومعاك ${fmt(cash)} للطوارئ.${t === 2 ? " هتسدّ الباقي من فائض 700 جنيه شهريًا." : ""}`,
        pick("هيفضل كام بعد التصليح؟", "ناقصك كام عشان تصلّحه؟", "تحتاج كام شهر تجمع اللي ناقص؟"),
        t === 2 ? "شهر" : "ج.م",
        t === 2 ? Math.ceil((cost - cash) / 700) : Math.abs(cash - cost),
        pick([1200, 3000, 1800], [900, 2500, 3400], [2, 3, 7]),
        "احسب الفرق بين الفاتورة والفلوس المتاحة الأول.",
        pick(
          "بعد التصليح فاضل 1,800 جنيه في الاحتياطي.",
          "الاحتياطي غطّى 2,500 ولسه ناقص 900.",
          "شهرين يدّوك 1,400 بس. في الشهر التالت تقدر تغطّي الـ 1,800.",
        ),
      );
    }
    case "inflation": {
      const years = pick(1, 2, 2),
        rate = pick(25, 10, 25);
      return problem(
        `شنطة رمضان بـ 1,000 جنيه. الأسعار بتزيد ${rate}٪ كل سنة لمدة ${years === 1 ? "سنة" : "سنتين"}.`,
        t === 2 ? "بنفس 10,000 جنيه، هتجيب كام شنطة كاملة بعدها؟" : "كام تمن الشنطة بعدها؟",
        t === 2 ? "شنطة" : "ج.م",
        t === 2
          ? Math.floor(purchasingPower(10000, rate, years) / 1000)
          : Math.round(1000 * (1 + rate / 100) ** years),
        pick([1250, 750, 1000], [1200, 1210, 1100], [5, 8, 6]),
        "الزيادة كل سنة على آخر سعر وصلت له الشنطة.",
        pick(
          "الزيادة 250 جنيه فوق الألف.",
          "السنة التانية بتزيد 110 جنيه على 1,100.",
          "الشنطة بقت بـ 1,562.50. ست شنط تكلّف 9,375 جنيه.",
        ),
      );
    }
    case "gold": {
      const gain = pick(0, 10, -10),
        fee = pick(0, 0, 200);
      const sale = 10000 * (1 + gain / 100) * 0.95 - fee;
      return problem(
        `اشتريت دهب بـ 10,000 جنيه. السعر ${pick("ثابت", "زاد 10٪", "قلّ 10٪")} والتاجر هيخصم 5٪ من السعر الجديد${fee ? " وكمان 200 جنيه مصاريف" : ""}.`,
        t === 2 ? "خسرت كام من المبلغ الأصلي؟" : "هتقبض كام لو بعت؟",
        "ج.م",
        Math.round(t === 2 ? 10000 - sale : sale),
        pick([500, 9500, 10000], [10500, 11000, 10450], [1650, 1500, 8350]),
        "احسب سعر السوق الجديد، بعدين اطرح فرق البيع والمصاريف.",
        `بعد الخصم هتستلم ${fmt(sale)} جنيه. الفرق عن الشراء ${fmt(Math.abs(sale - 10000))} جنيه.`,
      );
    }
    case "shop": {
      const owned = pick(5, 12, 12),
        total = pick(100, 200, 300);
      return problem(
        `عم حسن قسّم المحل لـ ${t === 2 ? 200 : total} سهم متساوي. معاك ${owned} سهم${t === 2 ? " وطلّع 100 سهم جديد لناس تانية" : ""}.`,
        "بقيت تملك كام في المية؟",
        "٪",
        (100 * owned) / total,
        pick([50, 5, 95], [6, 12, 24], [6, 12, 4]),
        "اقسم أسهمك على عدد الأسهم كلها بعد أي تغيير، واضرب في 100.",
        `معاك ${owned} من ${total} سهم، يعني ${(100 * owned) / total}٪ من المحل.`,
      );
    }
    case "profits": {
      const costs = pick(8000, 8000, 7500),
        payout = pick(100, 50, 60),
        shares = pick(10, 5, 12);
      const o = ownership(shares, 10000, costs, payout);
      return problem(
        `المحل باع بـ 10,000 ودفع ${fmt(costs)} تكاليف. هيوزّع ${payout}٪ من الربح ومعاك ${shares}٪ من الأسهم.`,
        "هيجيلك كام جنيه؟",
        "ج.م",
        o.dividend,
        pick([1000, 2000, 200], [100, 50, 500], [180, 300, 1200]),
        "المبيعات ناقص التكاليف، بعدين نسبة التوزيع، بعدين حصتك.",
        `الربح ${fmt(o.profit)}، اتوزّع منه ${fmt(o.distributed)}. نصيبك ${o.dividend} جنيه.`,
      );
    }
    case "price": {
      const price = pick(200, 250, 300),
        value = price * 100;
      return problem(
        `المحل 100 سهم وسعر الواحد ${price} جنيه.` +
          pick("", " معاك 8 أسهم.", " صافي الربح السنوي 2,500 جنيه."),
        pick("السوق مقيّم المحل بكام؟", "حصتك تسوى كام؟", "قيمة المحل كام مرّة ربح السنة؟"),
        t === 2 ? "مرّة" : "ج.م",
        pick(value, price * 8, value / 2500),
        pick([20000, 200, 2000], [25000, 250, 2000], [10, 12, 30]),
        "اضرب السعر في عدد الأسهم المطلوب. مضاعف الربحية هو قيمة الشركة ÷ الربح.",
        pick(
          "قيمة الـ 100 سهم مع بعض 20,000 جنيه.",
          "8 أسهم في 250 جنيه تساوي 2,000.",
          "قيمة المحل 30,000. اقسمها على 2,500 تلاقيها 12 مرة.",
        ),
      );
    }
    case "screen": {
      const debt = pick(18, 28, 12),
        cash = pick(10, 12, 19),
        income = pick(2, 3, 7);
      const status = screenRatios(debt, cash, income);
      const alerts = [debt > limits.review, cash > limits.review, income > limits.reviewIncome].filter(
        Boolean,
      ).length;
      return problem(
        `مصنع ملابس. قروض بفوايد ${debt}٪ وأرصدة في حسابات بفوايد ${cash}٪ من قيمته في السوق. فوايد البنك ${income}٪ من إيراداته.`,
        pick(
          "كام نسبة دخلت منطقة التنبيه أو عدّت الحد؟",
          "نسبة القروض أعلى من بداية تنبيه دفتر بكام نقطة مئوية؟",
          "فوايد البنك أعلى من حد الدخل بكام نقطة مئوية؟",
        ),
        t === 0 ? "نسبة" : "نقطة",
        pick(alerts, debt - limits.review, income - limits.income),
        [0, 1, 2],
        pick(
          "قارن كل رقم ببداية التنبيه بتاعه. لو مفيش ولا رقم أعلى، اكتب صفر.",
          "التنبيه بيبدأ فوق 27٪. احسب الفرق بين نسبة القروض و27.",
          "من كل 100 جنيه إيرادات، الحد 5 جنيه. كام جنيه زيادة؟",
        ),
        status === "halal"
          ? "مفيش تنبيهات في الأرقام دي. لسه لازم تراجع النشاط والبيانات الفعلية."
          : status === "doubtful"
            ? "28 ناقص 27 يساوي نقطة واحدة. راجع آخر قوائم الشركة، القروض لسه تحت حد 30٪."
            : "7 ناقص 5 يساوي نقطتين. الدخل عدى الحد حتى لو القروض قليلة.",
      );
    }
    case "invest": {
      const fee = pick(10, 20, 15);
      return problem(
        pick(
          "هتشتري 10 أسهم، الواحد بـ 50 جنيه والرسوم 10 جنيه.",
          "معاك 1,000 جنيه. السهم بـ 50 ورسوم الأمر 20 جنيه.",
          "اشتريت 20 سهم بـ 50 جنيه للواحد. بتدفع 15 جنيه في الشراء و15 في البيع.",
        ),
        pick("هتحتاج كام؟", "أقصى كام سهم كامل تقدر تشتري؟", "تبيع السهم بكام عشان ترجع فلوسك بالظبط؟"),
        t === 1 ? "سهم" : "ج.م",
        pick(500 + fee, Math.floor((1000 - fee) / 50), 50 + (fee * 2) / 20),
        pick([500, 510, 600], [18, 20, 19], [51.5, 50.75, 50]),
        "احسب الرسوم مرة لكل أمر، حتى لو السعر ثابت.",
        pick(
          "التكلفة 500 للأسهم و10 رسوم.",
          "بعد الرسوم فاضل 980، تكفي 19 سهم.",
          "إجمالي الرسوم 30 على 20 سهم. محتاج زيادة جنيه ونص للسهم.",
        ),
      );
    }
    case "future": {
      const min = t === 0 ? 10000 : 6000;
      const term = (n: number) => {
        const months = runway(n, t);
        return months === 180
          ? "المبلغ يكفّي الـ 15 سنة."
          : `الفلوس هتخلص بعد ${Math.floor(months / 12)} سنة و${months % 12} شهر. فاضل ${180 - months} شهر.`;
      };
      return {
        story:
          "بعت ورشة العيلة بـ 3 مليون جنيه. " +
          pick(
            "المصاريف ثابتة ومفيش عائد.",
            "مصاريفك هتزيد 10٪ كل سنة، من غير عائد.",
            "سيب 500 ألف للطوارئ والمصاريف هتزيد 10٪ سنويًا، من غير عائد.",
          ),
        ask: `تبدأ بكام شهريًا يكفّيك 15 سنة؟ الحد الأدنى ${fmt(min)} جنيه.`,
        unit: "ج.م",
        choices: pick([10000, 15000, 20000], [7000, 8000, 10000], [6500, 7000, 8000]),
        hint: t ? "في كل سنة اضرب مصروف السنة اللي قبلها في 1.1." : "15 سنة يعني 180 شهر. اقسم المبلغ عليهم.",
        accept: (n) => n >= min && runway(n, t) === 180,
        why: t
          ? "كل زيادة سنوية بتتحسب على آخر مصروف. دي تجربة بافتراضات ثابتة."
          : "أي مبلغ من 10,000 لحد 16,666.66 شهريًا يغطّي المدة.",
        consequence: (n) => (n < min ? "أقل من مصاريفك الأساسية." : term(n)),
      };
    }
    case "risk": {
      const f = factory(t, 1);
      return problem(
        `المصنع خسر ${f.loss}٪ وباقي الشركات ${f.other ? "خسرت " + f.other + "٪" : "سعرها ثابت"}.`,
        pick(
          "الموتوسيكل محتاج 2,000 جنيه. أنهي تقسيمة تسمح بالإصلاح من غير بيع أسهم؟",
          "لو نص فلوسك كاش ودفعت 2,000 للتصليح، فاضلك كام إجمالي؟",
          "لو نوّعت بين المصنع وباقي الشركات، هيفضل كام بعد بيع أسهم بـ 2,000 ودفع التصليح؟",
        ),
        t === 0 ? "" : "ج.م",
        pick(1, f.remaining - 2000, factory(t, 2).remaining - 2000),
        pick([0, 1, 2], [7500, 3000, 5500], [4000, 5000, 6000]),
        "الكاش بس متاح من غير بيع. احسب خسارة كل جزء لوحده وبعدين اطرح التصليح.",
        pick(
          "الـ 5,000 كاش تغطّي الإصلاح وتسيب 3,000 من غير بيع وقت الهبوط.",
          "2,500 في المصنع و3,000 كاش بعد التصليح.",
          "المصنع بقى 2,000 وباقي الشركات 4,000. بعد التصليح يفضل 4,000.",
        ),
        t === 0 ? allocations : undefined,
      );
    }
    case "split": {
      const b = budget({
        ...example,
        cash: 0,
        income: 1800000,
        spending: 1200000,
        saving: 300000,
        preserve: 25,
        growth: 60,
        opportunity: 15,
      });
      return problem(
        "قبضت 18,000 جنيه. أساسياتك 12,000 وحجزت 3,000 للطوارئ." +
          pick("", " حطّ 25٪ من الباقي لحفظ القيمة.", " من الباقي حطّ 25٪ لحفظ القيمة و60٪ للنمو."),
        pick(
          "فاضل كام للأظرف التانية؟",
          "ظرف حفظ القيمة فيه كام؟",
          "أقصى كام للفرص من غير ما تتخطّى 15٪ من الباقي؟",
        ),
        "ج.م",
        pick(b.available, b.preserve, b.opportunity) / 100,
        pick([4000, 3000, 9000], [750, 1000, 2500], [600, 1500, 450]),
        "اطرح الأساسيات والطوارئ الأول. النسب كلها من نفس الباقي.",
        pick(
          "بعد الأساسيات فاضل 6,000. نصهم للطوارئ والباقي 3,000 جنيه.",
          "ربع الـ 3,000 يساوي 750 جنيه.",
          "من الـ 3,000 خصصت 750 و1,800. فاضل 450 والفرص اختيارية.",
        ),
      );
    }
  }
}

export function rank(m: Mastery, id: Lesson) {
  return m[id]?.solved.length ?? 0;
}
export function nextTier(m: Mastery, id: Lesson) {
  return Math.min(2, rank(m, id)) as Tier;
}
export function challengeURL(m: Mastery, id: Lesson, t: Tier = nextTier(m, id)) {
  return "#challenge/" + id + "/" + t;
}
export function record(m: Mastery, id: Lesson, t: Tier, n: number) {
  const before = m[id] ?? { attempts: [0, 0, 0], solved: [] };
  const correct = validEgp(n) && puzzle(id, t).accept(n);
  if (t > before.solved.length) throw Error("Locked rank");
  const awarded = correct && t === before.solved.length ? xp[t] : 0;
  const attempts = before.attempts.slice();
  attempts[t]++;
  const solved = awarded ? [...before.solved, n] : before.solved;
  return { mastery: { ...m, [id]: { attempts, solved } }, correct, awarded };
}

export function readMastery(input: Mastery): Mastery {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Invalid progress");
  const result: Mastery = {};
  for (const id of order) {
    const v = input[id];
    if (!v) continue;
    if (
      !Array.isArray(v.attempts) ||
      v.attempts.length !== 3 ||
      v.attempts.some((n) => !Number.isSafeInteger(n) || n < 0) ||
      !Array.isArray(v.solved) ||
      v.solved.length > 3 ||
      v.solved.some((n, i) => !v.attempts[i] || !validEgp(n) || !puzzle(id, tiers[i]).accept(n))
    )
      throw Error("Invalid answers");
    result[id] = { attempts: v.attempts, solved: v.solved };
  }
  return result;
}
export function report(m: Mastery) {
  const done = order.filter((id) => rank(m, id) > 0);
  const points = order.reduce((sum, id) => sum + xp.slice(0, rank(m, id)).reduce((a, b) => a + b, 0), 0);
  const level = thresholds.filter((n) => n <= points).length - 1;
  const stamped = chapters.every((c) => pillarMedal(m, c.lessons) === 3);
  return { done, points, level, stamped };
}

// Awards are derived from verified solutions so existing notebooks retain their progress.
export function pillarMedal(m: Mastery, lessons: readonly Lesson[]) {
  const lowest = Math.min(...lessons.map((id) => rank(m, id)));
  return lowest >= 2 ? lowest : 0;
}
