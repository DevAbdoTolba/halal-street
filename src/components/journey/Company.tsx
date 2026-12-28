import { PriceTrail } from "@/components/PriceTrail";
import { NotebookLink } from "@/components/NotebookHeader";

import type { Stock } from "@/lib/types";
import { eligible } from "@/lib/criteria";
import { formatEgp, formatCompactEgp } from "@/lib/format";

export function CompanyStory({ stock: s, onClose }: { stock: Stock; onClose: () => void }) {
  const f = s.financials;
  return (
    <div className="company-story">
      <PriceTrail key={s.ticker} ticker={s.ticker} />
      <p>{s.valuation_summary_ar.split(". ")[0]}.</p>
      {eligible(s) && (f.price_egp ?? 0) > 0 ? (
        <a className="book-action" onClick={onClose} href={"#paper/" + s.ticker}>
          تداول بفلوس افتراضية
        </a>
      ) : (
        <p>
          الشراء التدريبي غير متاح للسهم ده. <NotebookLink href="/#screen">راجع شروط الفحص</NotebookLink>
        </p>
      )}
      <details className="definition">
        <summary>الشركة بتكسب إزاي؟ وليه النتيجة دي؟</summary>
        <p>
          إيراداتها {formatCompactEgp(f.revenue_egp)}. بعد التكاليف والمصاريف، صافي النتيجة{" "}
          {formatCompactEgp(f.net_income_egp)}. حتى لو الشركة كسبت، توزيع الأرباح مش مضمون.
        </p>
        <p>
          سعر سهم واحد {formatEgp(f.price_egp)}. لو اشتريت، بتملك حصة صغيرة وسعرها ممكن ينزل حتى لو الأرباح
          زادت.
        </p>
        <h3>ليه النتيجة دي؟</h3>
        <p>
          {eligible(s)
            ? "نشاطها متوافق حسب بياناتنا. " +
              (s.sector_ar === "بنوك إسلامية"
                ? "ده بنك إسلامي، ليه مراجعة منفصلة عن نسب الشركات العادية."
                : "نسب الدين والنقد والدخل غير المتوافق تحت حدود المراجعة في دفتر.")
            : s.shariah_reason_ar}
        </p>
        <p className="hint">
          {s.boycott_flag === false
            ? "مفيش علامة مقاطعة في بياناتنا. اتأكد بنفسك قبل أي قرار."
            : "مستبعد من التدريب لاعتبارات المقاطعة أو نقص البيانات."}{" "}
          الفحص للتعلّم، مش فتوى.
        </p>
      </details>
      <NotebookLink href="/#invest" className="book-link">
        إمتى أكون جاهز أستثمر؟
      </NotebookLink>
      <details className="definition">
        <summary>فترة البيانات والمصادر</summary>
        {eligible(s) && <p>{s.shariah_reason_ar}</p>}
        <p dir="ltr">{s.aaoifi_ratios.data_period}</p>
        <p dir="ltr">{s.sources.join(" · ")}</p>
      </details>
    </div>
  );
}
