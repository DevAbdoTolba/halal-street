import { useState, type ReactNode } from "react";
import { ShoppingBasket } from "lucide-react";
import {
  budget,
  example,
  lossScenario,
  ownership,
  project,
  purchasingPower,
  type Lesson,
} from "@/lib/journey";
import type { Ledger } from "@/lib/ledger";
import { maxEgp, piastres, validEgp } from "@/lib/money";
import { screenRatios, limits } from "@/lib/criteria";
import { Choices, Count, Definition, Frame, AmountControl, fmt, money } from "./Controls";
import { Reading } from "../Reading";
import { Storefront } from "./Storefront";

type Values = Record<string, number>;
type Done = (to: string, data: Values) => void;

export function Labs({ id, ledger, finish }: { id: Lesson; ledger: Ledger; finish: Done }) {
  const { plan, scenarios } = ledger.journey;
  const p = plan ?? { ...example, ...scenarios.safety };
  const b = budget(p, plan ? (ledger.entries[0]?.amount ?? 0) : undefined);
  const [data, update] = useState<Values>(scenarios[id] ?? {});
  const get = (key: string, initial: number, max: number, min = 0) =>
    Math.max(min, Math.min(max, Math.round(data[key] ?? initial)));
  const amount = (key: string, initial: number, min = 0) => {
    const n = data[key] ?? initial;
    return validEgp(n) && n >= min ? n : initial;
  };
  const set = (key: string) => (value: number) => update((prev) => ({ ...prev, [key]: value }));
  const dial = (key: string, label: string, value: number, max = maxEgp, unit = "ج.م", min = 0) => (
    <AmountControl label={label} value={value} min={min} max={max} onChange={set(key)} unit={unit} />
  );
  const frame = (content: ReactNode, to: string, next: string, extra?: ReactNode, more?: ReactNode) => (
    <Frame lesson={id} next={next} action={() => finish(to, data)} extra={extra} more={more}>
      {content}
    </Frame>
  );

  if (id === "shock") {
    const short = b.net <= 0;
    const expense = amount("bill", 1000);
    const adjust = amount("adjust", 0);
    const left = b.cash - piastres(expense);
    const net = b.net + piastres(adjust);
    return frame(
      <>
        <p>
          {plan ? "بأرقام خطتك" : "مثال للتجربة"} · معاك {money(b.cash)} للطوارئ. التلاجة باظت. بعد التصليح،
          الفلوس تكفّيك كام يوم؟
        </p>
        <div className="jot">
          <strong>
            {left < 0 ? "ناقصك " : "هيتبقّى "}
            {money(Math.abs(left))}
          </strong>
          {p.spending > 0 && (
            <p>تغطية {fmt(Math.floor((Math.max(0, left) * 30) / p.spending))} يوم بعد التصليح.</p>
          )}
        </div>
        {dial("bill", "تكلفة التصليح", expense)}
        {dial("adjust", "دخل إضافي أو تقليل مصاريف شهريًا", adjust)}
        <p>
          {net < 0 ? "عجز الشهر" : "فائض الشهر"} بعد التغيير {money(Math.abs(net))}.
          {net > 0 && expense > 0
            ? " تقدر تعوّض التكلفة في " + Math.ceil(piastres(expense) / net) + " شهر."
            : " جرّب تغيّر الأرقام من غير ما تمسّ خطتك."}
        </p>
        <Definition term="surplus" />
      </>,
      "inflation",
      "شوف تأثير الأسعار",
      short && (
        <a className="book-link" href="#safety">
          راجع أرقامك
        </a>
      ),
    );
  }

  if (id === "inflation") {
    const rate = get("inflation", 10, 40),
      years = get("years", 5, 25, 1);
    const real = purchasingPower(10000, rate, years);
    return frame(
      <>
        <p>١٠٬٠٠٠ جنيه يجيبوا ١٠ شنط طلبات النهارده. لو الأسعار زادت كل سنة، نفس الفلوس هتجيب كام شنطة؟</p>
        <div className="jot">
          <div className="baskets" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => (
              <ShoppingBasket key={i} style={{ opacity: i < Math.floor(real / 1000) ? 1 : 0.18 }} />
            ))}
          </div>
          <strong>{fmt(real / 1000)} شنطة</strong>
          <p>
            قيمة المبلغ بأسعار النهارده حوالي <Count value={Math.round(real)} /> جنيه.
          </p>
        </div>
        {dial("inflation", "زيادة الأسعار كل سنة", rate, 40, "٪")}
        {dial("years", "بعد كام سنة؟", years, 25, "سنة", 1)}
        <Definition term="inflation" />
      </>,
      "gold",
      "طب لو اشتريت دهب؟",
      <a className="book-link" href="#shop">
        جرّب تملك سهم
      </a>,
    );
  }

  if (id === "gold") {
    const change = get("change", 0, 60, -60),
      spread = get("spread", 5, 25);
    const capital = amount("capital", 10000, 0.01);
    const sale = capital * (1 + change / 100) * (1 - spread / 100);
    return frame(
      <>
        <p>التاجر هيشتريه منك بسعر أقل من سعر البيع للناس.</p>
        <div className="jot">
          <p>كاش {fmt(capital)} ج.م</p>
          <strong>الدهب بعد البيع {fmt(sale)} ج.م</strong>
          <p>الفرق {fmt(sale - capital)} جنيه. المصنعية والحفظ ممكن يقلّلوا اللي يرجعلك كمان.</p>
        </div>
        {dial("capital", "مبلغ شراء الدهب", capital, maxEgp, "ج.م", 0.01)}
        {dial("change", "تغيّر سعر الدهب", change, 60, "٪", -60)}
        {dial("spread", "الفرق عند البيع", spread, 25, "٪")}
        <p>وقت الطوارئ ممكن تضطر تبيع بسعر أقل. اتأكد من الملكية والقبض الفوري وسهولة البيع.</p>
        <Definition term="spot-gold" />
      </>,
      "shop",
      "جرّب تملك جزء من مشروع",
      <a className="book-link" href="/tools#gold">
        بيانات الذهب
      </a>,
    );
  }

  const shares = get("shares", scenarios.shop?.shares ?? 5, 100, 1);
  const mango = get("mango", scenarios.shop?.mango ?? 0, 1);
  const sales = amount("sales", scenarios.profits?.sales ?? 10000);
  const costs = amount("costs", scenarios.profits?.costs ?? 8000);
  const payout = get("payout", 50, 100);
  const shop = ownership(shares, sales, costs, payout);
  if (id === "shop")
    return frame(
      <>
        <p>تخيّل صاحبك فتح محل عصير وقسّم ملكيته لـ١٠٠ حتّة متساوية. كل مربّع سهم، والأخضر بتاعك.</p>
        <Storefront mango={!!mango} shares={shares} />
        {dial("shares", "عدد أسهمك", shares, 100, "سهم", 1)}
        <Choices
          label="نوع العصير"
          options={[
            [0, "برتقال"],
            [1, "مانجا"],
          ]}
          selected={mango}
          change={set("mango")}
        />
        <Definition term="share" />
      </>,
      "profits",
      "شوف نصيبك من المكسب",
    );

  if (id === "profits")
    return frame(
      <>
        <p>معاك {shares} سهم من أصل ١٠٠. المحل بيبيع عصير ويدفع إيجار ومرتبات وتكاليف الفاكهة.</p>
        <div className="jot">
          <p>
            {shop.profit >= 0 ? "صافي الربح" : "خسارة المحل"} {fmt(Math.abs(shop.profit))} جنيه
          </p>
          <strong>هيوصلك {fmt(shop.dividend)} جنيه</strong>
          <p>
            {shop.profit > 0
              ? "المحل وزّع " + fmt(shop.distributed) + " واحتفظ بـ" + fmt(shop.retained) + " جنيه عشان يكبر."
              : "مفيش توزيع من أرباح الفترة. قيمة حصتك ممكن تقل."}
          </p>
        </div>
        {dial("sales", "مبيعات السنة", sales)}
        {dial("costs", "كل التكاليف", costs)}
        {dial("payout", "نسبة توزيع الأرباح", payout, 100, "٪")}
        <details className="definition">
          <summary>سؤال سريع · لو المبيعات زادت، نصيبك لازم يزيد؟</summary>
          <Choices
            label="المبيعات والتوزيعات"
            selected={data.answer ?? -1}
            change={set("answer")}
            options={[
              [1, "آه"],
              [0, "مش شرط"],
            ]}
          />
          {data.answer != null && (
            <p role="status">
              {data.answer === 0 ? "بالضبط!" : "جرّب تزوّد التكاليف كمان."} لو المبيعات زادت ألف والتكاليف زادت
              ألفين، الربح هيقل ألف. وممكن المحل يحتفظ بكل الربح.
            </p>
          )}
        </details>
        <Definition term="profit" />
      </>,
      "price",
      "احسب قيمة المحل",
    );

  if (id === "price") {
    const price = amount("price", 200, 0.01);
    return frame(
      <>
        <p>صاحبك عرض يشتري سهمك في محل العصير. لو زوّد عرضه، قيمة المحل تبقى كام؟</p>
        <div className="jot">
          <strong>قيمة الـ١٠٠ سهم {fmt(price * 100)} جنيه</strong>
          <p>
            حصتك {fmt(price * shares)} جنيه.{" "}
            {shop.profit > 0
              ? "سعر المحل يساوي " + fmt((price * 100) / shop.profit) + " مرّة ربح السنة."
              : "مفيش ربح موجب نحسب عليه مضاعف الربحية."}
          </p>
        </div>
        {dial("price", "سعر السهم", price, maxEgp, "ج.م", 0.01)}
        <Definition term="market-cap" />
        <Definition term="pe" />
        <Definition term="etf" />
      </>,
      "screen",
      "جرّب الفحص الشرعي",
    );
  }

  if (id === "screen") {
    const debt = get("debt", 20, 60),
      cash = get("cash", 10, 60),
      income = get("income", 2, 10);
    const status = screenRatios(debt, cash, income);
    return frame(
      <>
        <p>
          نفترض إن نشاط المحل مباح. جرّب تزوّد الديون وراقب النتيجة. بنقسم الديون والنقد على القيمة السوقية،
          والدخل غير المتوافق على الإيرادات.
        </p>
        <div className="jot">
          <strong>
            {status === "halal"
              ? "عدّى فحص النسب"
              : status === "doubtful"
                ? "محتاج مراجعة"
                : "تجاوز حدود الفحص"}
          </strong>
          <p>
            حدود الدفتر {limits.capital}٪ للدين والنقد و{limits.income}٪ للدخل. بنطلب مراجعة من فوق{" "}
            {limits.review}٪ أو {limits.reviewIncome}٪ لحدّ الحد المسموح، وكمان لو رقم ناقص.
          </p>
        </div>
        {dial("debt", "ديون بفوايد", debt, 60, "٪")}
        {dial("cash", "النقد والأدوات بفوايد", cash, 60, "٪")}
        {dial("income", "دخل غير متوافق", income, 10, "٪")}
        <p>ده فحص تعليمي مبسّط، والفتوى لأهل الاختصاص. عضوية مؤشر EGX33 ليها منهجية منفصلة.</p>
        <Definition term="egx33" />
      </>,
      "/tools#screener",
      "افحص شركة مصرية",
      <button onClick={() => finish("invest", data)} className="book-link">
        كمّل من غير بيانات السوق
      </button>,
    );
  }

  if (id === "risk") {
    const loss = get("loss", 20, 90),
      share = get("share", 25, 100),
      bill = amount("bill", 2000);
    const other = get("other", 5, 90);
    const capital = amount("capital", 10000, 0.01);
    const r = lossScenario(capital, loss, share, other);
    return frame(
      <>
        {dial("capital", "المبلغ اللي معاك", capital, maxEgp, "ج.م", 0.01)}
        <div className="jot">
          <div className="between">
            كله في السهم<b>{fmt(r.concentrated)} ج.م</b>
          </div>
          <progress max={capital} value={r.concentrated} aria-label="سهم واحد" />
          <div className="between">
            مع احتياطي نقدي<b>{fmt(r.mixed)} ج.م</b>
          </div>
          <progress max={capital} value={r.mixed} aria-label="مع احتياطي" />
          <div className="between">
            مع شركات تانية<b>{fmt(r.diversified)} ج.م</b>
          </div>
          <progress max={capital} value={r.diversified} aria-label="مع شركات تانية" />
          <div className="between">
            الصعود المطلوب للتعويض<b>{fmt(r.recovery)}٪</b>
          </div>
        </div>
        {dial("loss", "خسارة السهم", loss, 90, "٪")}
        {dial("share", "نصيب الشركة من فلوسك", share, 100, "٪")}
        {dial("other", "خسارة باقي الشركات", other, 90, "٪")}
        {dial("bill", "مصاريف مفاجئة", bill)}
        <div className="jot between">
          الناقص بعد الاحتياطي<b>{fmt(Math.max(0, bill - (capital * (100 - share)) / 100))} ج.م</b>
        </div>
        <details className="definition">
          <summary>لو خسرت النص، زيادة ٥٠٪ ترجعك لنفس المبلغ؟</summary>
          <Choices
            label="تعويض الخسارة"
            selected={data.answer ?? -1}
            change={set("answer")}
            options={[
              [1, "آه"],
              [0, "لأ"],
            ]}
          />
          {data.answer != null && (
            <p role="status">
              {data.answer === 0 ? "حسبتها صح!" : "خلّينا نحسبها."} لو ١٠٠ نزلت لـ٥٠، الزيادة ٥٠٪ هتوصّلك لـ٧٥
              بس. محتاج تضاعف الـ٥٠ عشان ترجع لـ١٠٠.
            </p>
          )}
        </details>
        <Definition term="diversify" />
      </>,
      "split",
      "قسّم الفائض",
      <a className="book-link" href="/tools#time">
        لو كنت استثمرت زمان؟
      </a>,
    );
  }

  if (id === "future") {
    const monthly = amount("monthly", plan ? b.available / 100 : 1000);
    const years = get("years", 20, 50, 1),
      rate = get("rate", 0, 25, -15),
      inflation = get("inflation", 5, 35);
    const spending = amount("spending", p.spending / 100),
      yieldPct = get("yield", 4, 12);
    const result = project(monthly, years, rate, inflation, spending, yieldPct);
    const later = project(monthly, Math.max(0, years - 5), rate, inflation, spending, yieldPct);
    return frame(
      <>
        <div className="jot projection">
          <div className="between">
            <div>
              <span>بعد {years} سنة · إجمالي تقديري</span>
              <strong>{fmt(result.total)} ج.م</strong>
            </div>
            {monthly > 0 && (
              <div className="timeline" aria-label="قيمة الاستثمار في آخر كل سنة">
                {Array.from({ length: years }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      height:
                        (100 * project(monthly, i + 1, rate, inflation, spending, yieldPct).total) /
                          (result.total || 1) +
                        "%",
                    }}
                  />
                ))}
              </div>
            )}
          </div>
          <p>
            التوزيعات شهريًا بأسعار النهارده {fmt(result.income)} جنيه.{" "}
            {result.gap > 0 ? "ناقصك " + fmt(result.gap) + " جنيه." : "غطّيت هدفك."}
          </p>
        </div>
        {plan && monthly > b.available / 100 && (
          <p className="small-note">المبلغ أكبر من المتاح بعد الطوارئ ({money(b.available)}).</p>
        )}
        {dial("monthly", "تحط كام كل شهر؟", monthly)}
        {dial("years", "المدة", years, 50, "سنة", 1)}
        {dial("spending", "هدفك الشهري دلوقتي", spending)}
        <Choices
          label="العائد السنوي المفترض"
          selected={rate}
          change={set("rate")}
          options={[
            [-5, "خسارة ٥٪"],
            [0, "من غير نمو"],
            [4, "نمو ٤٪"],
          ]}
        />
        <p className="small-note">
          عائد {rate}٪ · تضخم {inflation}٪ · توزيعات {yieldPct}٪ سنويًا. تقديرات قبل الرسوم والضرائب، مش ضمان.
        </p>
      </>,
      "risk",
      "اختبر الخسارة",
      <a className="book-link" href="/tools#retire">
        حساب التوزيعات بأسهم فعلية
      </a>,
      <>
        <details className="definition">
          <summary>عدّل افتراضات الحسبة</summary>
          {dial("rate", "العائد السنوي مع إعادة الاستثمار", rate, 25, "٪", -15)}
          {dial("inflation", "التضخم", inflation, 35, "٪")}
          {dial("yield", "توزيعات سنوية وقت التقاعد", yieldPct, 12, "٪")}
        </details>
        <details className="definition">
          <summary>عشان أوصل لهدفي، أحوّش كام؟</summary>
          <p>
            {result.needed === null
              ? "من غير توزيعات مفيش دخل شهري من المصدر ده."
              : "هتحتاج تحط " + fmt(result.needed) + " جنيه شهريًا."}
            {plan && " المتاح بعد الطوارئ " + money(b.available) + "."}
            {plan &&
              (result.needed ?? 0) > b.available / 100 &&
              " المبلغ أكبر من المتاح. جرّب فترة أطول أو هدف أقل."}
          </p>
          <p>
            دفعت {fmt(result.paid)} · {result.total >= result.paid ? "نمو" : "خسارة"}{" "}
            {fmt(Math.abs(result.total - result.paid))} جنيه.
          </p>
          <p>
            القيمة بأسعار النهارده {fmt(result.real)} جنيه. بنقسم توزيعات السنة على ١٢ عشان نحسب متوسط الدخل
            الشهري.
          </p>
        </details>
        {years > 5 && monthly > 0 && (
          <details className="definition">
            <summary>طب لو اتأخرت ٥ سنين؟</summary>
            <p>
              عند نفس الموعد هتجمع {fmt(later.total)} جنيه. الفرق {fmt(result.total - later.total)} جنيه.
            </p>
          </details>
        )}
        <Definition term="compound" />
      </>,
    );
  }
  const fee = amount("fee", 10),
    qty = get("qty", 10, 1e9, 1);
  return frame(
    <>
      <p>
        {plan && b.net <= 0
          ? "مفيش فائض شهري. خليك في التدريب لحد ما تغطّي مصاريفك."
          : plan && (b.gap || !p.spending)
            ? "راجع احتياطي الطوارئ قبل ما تخاطر بفلوسك."
            : "لو هتحتاج الفلوس قريب أو مش هتقدر تتحمّل خسارتها، خليك في التدريب."}
        {plan && (
          <>
            {" "}
            <a href="#safety">راجع خطتك</a>
          </>
        )}
      </p>
      <div className="jot">
        <b>أمر افتراضي لسهم بـ ٥٠ جنيه</b>
        {dial("qty", "عدد الأسهم", qty, 1e9, "سهم", 1)}
        {dial("fee", "رسوم الشراء", fee)}
        <strong>التكلفة {fmt(50 * qty + fee)} ج.م</strong>
        <p>لو بعت بنفس السعر ودفعت نفس الرسوم، هتخسر {fmt(2 * fee)} جنيه.</p>
      </div>
    </>,
    "future",
    "احسب مستقبلك",
    <a className="book-link" href="/tools#paper">
      جرّب أمر افتراضي
    </a>,
    <>
      <details className="definition">
        <summary>ليه بخسر لو السعر ثابت؟</summary>
        <p>دفعت رسوم مرة وإنت بتشتري ومرة وإنت بتبيع. اسأل السمسار عن تكلفة العمليتين قبل ما تقرّر.</p>
        <Reading term="fees" />
      </details>
      <details className="definition">
        <summary>تتأكد من السمسار إزاي؟</summary>
        <p>
          طابق اسم الشركة القانوني ورقم الترخيص ونشاط السمسرة مع{" "}
          <a
            href="https://fra.gov.eg/category/lc01registration/ouelregistration/"
            target="_blank"
            rel="noreferrer"
          >
            سجلات الرقابة المالية
          </a>
          . راجع عضوية الشركة في{" "}
          <a href="https://www.egx.com.eg/" target="_blank" rel="noreferrer">
            البورصة المصرية
          </a>
          . اتصل بالرقم الرسمي بنفسك.
        </p>
        <p>
          اسأل عن إثبات الهوية ومتطلبات السن والولي لو قاصر، وكود التداول وأمين الحفظ ودورة التسوية. اطلب كشف
          المصاريف مكتوب. اختار حساب نقدي بدون هامش أو فوايد.
        </p>
        <p>
          راجع رمز الشركة والفحص الشرعي والكمية والسعر الأقصى ومدة الأمر. التنفيذ ممكن يكون جزئي. راجع إشعار
          التنفيذ وكشف الحفظ. ما تحوّلش لحساب شخصي، وابعد عن وعود الربح المضمون.
        </p>
        <small>
          <a href="https://iinvest.org.eg/" target="_blank" rel="noreferrer">
            توعية المستثمر
          </a>{" "}
          · راجع الشروط الحالية قبل فتح حساب.
        </small>
      </details>
    </>,
  );
}
