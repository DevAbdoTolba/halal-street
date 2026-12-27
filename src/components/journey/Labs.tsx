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
import { screenRatios, limits } from "@/lib/criteria";
import { Choices, Count, Definition, Frame, Slider, fmt, money } from "./Controls";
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
  const set = (key: string) => (value: number) => update((prev) => ({ ...prev, [key]: value }));
  const dial = (key: string, label: string, value: number, max: number, unit = "ج.م", min = 0) => (
    <Slider label={label} value={value} min={min} max={max} onChange={set(key)} unit={unit} />
  );
  const frame = (content: ReactNode, to: string, next: string, extra?: ReactNode) => (
    <Frame lesson={id} next={next} action={() => finish(to, data)} extra={extra}>
      {content}
    </Frame>
  );

  if (id === "shock") {
    const short = b.net <= 0;
    const expense = get("bill", 1000, 50000);
    const adjust = get("adjust", 0, 50000);
    const left = b.cash - expense * 100;
    const net = b.net + adjust * 100;
    return frame(
      <>
        <p>
          {plan ? "بأرقام خطتك" : "مثال للتجربة"} · معاك {money(b.cash)} للطوارئ. لو حاجة باظت واحتاجت تصليح،
          هيحصل إيه؟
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
        {dial("bill", "تكلفة التصليح", expense, 50000)}
        {dial("adjust", "دخل إضافي أو تقليل مصاريف شهريًا", adjust, 50000)}
        <p>
          {net < 0 ? "عجز الشهر" : "فائض الشهر"} بعد التغيير {money(Math.abs(net))}.
          {net > 0 && expense > 0
            ? " تقدر تعوّض التكلفة في " + Math.ceil((expense * 100) / net) + " شهر."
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
    const sale = 10000 * (1 + change / 100) * (1 - spread / 100);
    return frame(
      <>
        <p>مثال افتراضي. اشتريت دهب بـ١٠ آلاف جنيه. التاجر هيشتريه منك بسعر أقل من سعر البيع للناس.</p>
        <div className="jot">
          <p>كاش 10,000 ج.م</p>
          <strong>الدهب بعد البيع {fmt(sale)} ج.م</strong>
          <p>الفرق {fmt(sale - 10000)} جنيه. المصنعية والحفظ ممكن يقلّلوا اللي يرجعلك كمان.</p>
        </div>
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
  const sales = get("sales", scenarios.profits?.sales ?? 10000, 50000);
  const costs = get("costs", scenarios.profits?.costs ?? 8000, 50000);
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
        {dial("sales", "مبيعات السنة", sales, 50000)}
        {dial("costs", "كل التكاليف", costs, 50000)}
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
    const price = get("price", 200, 1000, 1);
    return frame(
      <>
        <p>المشترين والبائعين بيغيّروا سعر السهم حسب توقعاتهم. غيّر السعر من غير ما تغيّر ربح المحل.</p>
        <div className="jot">
          <strong>قيمة الـ١٠٠ سهم {fmt(price * 100)} جنيه</strong>
          <p>
            حصتك {fmt(price * shares)} جنيه.{" "}
            {shop.profit > 0
              ? "سعر المحل يساوي " + fmt((price * 100) / shop.profit) + " مرّة ربح السنة."
              : "مفيش ربح موجب نحسب عليه مضاعف الربحية."}
          </p>
        </div>
        {dial("price", "سعر السهم", price, 1000, "ج.م", 1)}
        <Definition term="market-cap" />
        <Definition term="pe" />
        <p>
          لو حطيت كل فلوسك في المحل، مشكلة واحدة ممكن تأثر على كل المبلغ. صندوق متنوّع بيوزّع المخاطرة. راجع
          مكوّناته ورسومه وتوافقه الأول.
        </p>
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
      bill = get("bill", 2000, 10000);
    const other = get("other", 5, 90);
    const r = lossScenario(10000, loss, share, other);
    return frame(
      <>
        <p>معاك ١٠ آلاف جنيه. قارن بين سهم واحد، وسهم مع كاش للطوارئ، ونفس السهم مع شركات تانية.</p>
        <div className="jot">
          <div className="between">
            كله في السهم<b>{fmt(r.concentrated)} ج.م</b>
          </div>
          <progress max={10000} value={r.concentrated} aria-label="سهم واحد" />
          <div className="between">
            مع احتياطي نقدي<b>{fmt(r.mixed)} ج.م</b>
          </div>
          <progress max={10000} value={r.mixed} aria-label="مع احتياطي" />
          <div className="between">
            مع شركات تانية<b>{fmt(r.diversified)} ج.م</b>
          </div>
          <progress max={10000} value={r.diversified} aria-label="مع شركات تانية" />
          <p>السهم محتاج يطلع {fmt(r.recovery)}٪ عشان يرجع لسعره الأول.</p>
        </div>
        {dial("loss", "خسارة السهم", loss, 90, "٪")}
        {dial("share", "نصيب الشركة من فلوسك", share, 100, "٪")}
        {dial("other", "خسارة باقي الشركات", other, 90, "٪")}
        {dial("bill", "مصاريف مفاجئة", bill, 10000)}
        <p>
          في حالة السهم مع كاش، بعد الاحتياطي هتحتاج تسيّل أو تدبّر{" "}
          {fmt(Math.max(0, bill - 100 * (100 - share)))} جنيه. التنويع بيقلّل أثر شركة واحدة، لكن السوق كله
          ممكن ينزل.
        </p>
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
    const monthly = get(
      "monthly",
      plan && b.available >= 100 ? Math.min(50000, Math.floor(b.available / 100)) : 1000,
      50000,
    );
    const years = get("years", 20, 50, 1),
      rate = get("rate", 0, 25, -15),
      inflation = get("inflation", 5, 35);
    const spending = get("spending", Math.min(100000, p.spending / 100), 100000),
      yieldPct = get("yield", 4, 12);
    const result = project(monthly, years, rate, inflation, spending, yieldPct);
    const later = project(monthly, Math.max(0, years - 5), rate, inflation, spending, yieldPct);
    return frame(
      <>
        <p>عايز تعيش بكام شهريًا لو بطّلت شغل؟ الربح والتوزيعات مش مضمونين.</p>
        {plan && monthly > b.available / 100 && (
          <p className="small-note">
            ده مثال للتعلّم بس. المتاح عندك بعد الطوارئ {money(b.available)}، أقل من المبلغ في التجربة.
          </p>
        )}
        <div className="jot">
          <p>بعد {years} سنة بالجنيه</p>
          <strong>{fmt(result.total)} ج.م</strong>
          <p>
            دفعت {fmt(result.paid)} · {result.total >= result.paid ? "نمو" : "خسارة"}{" "}
            {fmt(Math.abs(result.total - result.paid))}
          </p>
          <p>
            بأسعار النهارده {fmt(result.real)} جنيه. دخل شهري مفترض {fmt(result.income)}، والفجوة{" "}
            {fmt(result.gap)} جنيه.
          </p>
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
          {data.delay === 1 && (
            <p>
              لو اتأخرت ٥ سنين، عند نفس الموعد هتجمع {fmt(later.total)} جنيه. الفرق{" "}
              {fmt(result.total - later.total)}.
            </p>
          )}
          <button className="book-link" onClick={() => set("delay")(data.delay === 1 ? 0 : 1)}>
            {data.delay === 1 ? "اخفي المقارنة" : "طب لو اتأخرت ٥ سنين؟"}
          </button>
        </div>
        {dial("monthly", "تحط كام كل شهر؟", monthly, 50000)}
        {dial("years", "المدة", years, 50, "سنة", 1)}
        {dial("spending", "هدفك الشهري بأسعار النهارده", spending, 100000)}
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
        <details>
          <summary>عدّل افتراضات الحسبة</summary>
          {dial("rate", "العائد السنوي مع إعادة الاستثمار", rate, 25, "٪", -15)}
          {dial("inflation", "التضخم", inflation, 35, "٪")}
          {dial("yield", "توزيعات سنوية وقت التقاعد", yieldPct, 12, "٪")}
        </details>
        <p>
          افترضنا عائد {rate}٪ وتضخم {inflation}٪، وبعد المدة توزيعات {yieldPct}٪ سنويًا قبل الرسوم والضرائب.
          بنحوّلها لمتوسط شهري.
        </p>
        <p>
          {result.needed === null
            ? "من غير توزيعات مش هتقدر تغطّي الهدف من الدخل ده."
            : "للوصول لهدفك بالحسبة دي هتحتاج تحط " + fmt(result.needed) + " جنيه شهريًا."}
          {plan &&
            monthly <= b.available / 100 &&
            " المتاح بعد احتياطي الطوارئ " + money(b.available) + " قبل باقي الأظرف."}
          {plan &&
            Math.max(result.needed ?? 0, monthly) > b.available / 100 &&
            " المبلغ أكبر من المتاح. جرّب فترة أطول أو هدف أقل."}
        </p>
        <Definition term="compound" />
      </>,
      "risk",
      "اختبر الخسارة",
      <a className="book-link" href="/tools#retire">
        حساب التوزيعات بأسهم فعلية
      </a>,
    );
  }
  const fee = get("fee", 10, 100),
    qty = get("qty", 10, 100, 1);
  return frame(
    <>
      {plan && (
        <div className="jot">
          {b.net <= 0
            ? "حسب خطتك مفيش فائض دلوقتي. عالج عجز الشهر قبل المخاطرة."
            : b.gap || !p.spending
              ? "لسه محتاج تراجع احتياطي الطوارئ."
              : "غطّيت هدف الأمان اللي اخترته. راجع أفقك الزمني ومدى تحمّلك للخسارة."}{" "}
          <a href="#safety">راجع خطتك</a>
        </div>
      )}
      <p>
        لو هتحتاج الفلوس قريب أو الطوارئ لسه ناقصة، خليك في التدريب. راجع التزاماتك وقدرتك تتحمّل خسارة قبل أي
        خطوة.
      </p>
      <div className="jot">
        <b>أمر افتراضي لسهم بـ ٥٠ جنيه</b>
        {dial("qty", "عدد الأسهم", qty, 100, "سهم", 1)}
        {dial("fee", "مجموع الرسوم المفترضة", fee, 100)}
        <strong>التكلفة {fmt(50 * qty + fee)} ج.م</strong>
        <p>لو بعت بنفس السعر ودفعت نفس الرسوم، هتخسر {2 * fee} جنيه.</p>
      </div>
      <details open>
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
          · مراجعة روابط الهيئة ٢٧ ديسمبر ٢٠٢٦. راجع الشروط الحالية قبل فتح حساب.
        </small>
      </details>
    </>,
    "future",
    "احسب مستقبلك",
    <a className="book-link" href="/tools#paper">
      جرّب أمر افتراضي
    </a>,
  );
}
