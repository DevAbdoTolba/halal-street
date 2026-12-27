import { NotebookLink } from "@/components/NotebookHeader";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import type { Stock } from "@/lib/types";
import { eligible } from "@/lib/criteria";
import { formatEgp, formatCompactEgp } from "@/lib/format";

export function Companies({ stocks, select }: { stocks: Stock[]; select: (s: Stock) => void }) {
  const [query, search] = useState("");
  const companies = stocks
    .filter(
      (s) => eligible(s) && (s.name_ar + " " + s.ticker).toLowerCase().includes(query.toLowerCase().trim()),
    )
    .sort((a, b) => a.name_ar.localeCompare(b.name_ar, "ar"));
  return (
    <section className="company-list">
      <p>السهم حتّة صغيرة من شركة. افتح أي اسم عشان تعرف بتكسب منين، وإزاي اتفحصت.</p>
      <label>
        دور بالاسم أو الرمز
        <input
          type="search"
          value={query}
          placeholder="مثلاً مصر للألومنيوم أو EGAL"
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <p className="hint">الشركات اللي عدّت فحص التدريب، بالترتيب الأبجدي. دي مش ترشيحات. </p>
      {companies.length === 0 && <p>مفيش شركة مطابقة هنا.</p>}
      {companies.map((s) => (
        <button key={s.ticker} onClick={() => select(s)}>
          <span>
            {s.name_ar}
            <small>
              {s.sector_ar} · {s.ticker}
            </small>
          </span>
          <bdi>{formatEgp(s.financials.price_egp)}</bdi>
          <ChevronLeft size={18} />
        </button>
      ))}
    </section>
  );
}

export function CompanyStory({ stock: s, onClose }: { stock: Stock; onClose: () => void }) {
  const f = s.financials;
  return (
    <div className="company-story">
      <h3>الشركة بتعمل إيه؟</h3>
      <p>{s.valuation_summary_ar.split(". ")[0]}.</p>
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
      {eligible(s) && (f.price_egp ?? 0) > 0 ? (
        <a className="book-action" onClick={onClose} href={"#paper/" + s.ticker}>
          جرّب بسعر السهم ده بفلوس افتراضية
        </a>
      ) : (
        <p>
          الشراء التدريبي غير متاح للسهم ده. <NotebookLink href="/#screen">راجع شروط الفحص</NotebookLink>
        </p>
      )}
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
