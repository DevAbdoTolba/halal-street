import { NotebookLink } from "@/components/NotebookHeader";
import { useState } from "react";
import type { HistoryFile, HistoryPoint, Stock } from "@/lib/types";
import { replay, SERIES, seriesValue } from "@/lib/history-math";
import { eligible } from "@/lib/criteria";
import { AmountControl, fmt } from "./Controls";

export function TimeMachine({
  history,
  stocks,
}: {
  history: { metadata: HistoryFile["metadata"]; monthly_points: HistoryPoint[] };
  stocks: Stock[];
}) {
  const choices = SERIES.filter(
    (s) => ["GOLD", "SPX"].includes(s.id) || stocks.some((stock) => stock.ticker === s.id && eligible(stock)),
  );
  const points = history.monthly_points;
  const last = points.length - 1;
  const [asset, choose] = useState<string>(choices[0]?.id);
  const [capital, invest] = useState(1000);
  const [start, from] = useState(Math.max(0, last - 12));
  const [cursor, seek] = useState(last);
  const [fee, setFee] = useState(0);
  const [inflation, setInflation] = useState(0);
  const result = replay(
    points.slice(start).map((p) => seriesValue(p, asset, "egp")),
    capital,
    cursor - start,
    fee,
    inflation,
  );
  if (!result)
    return (
      <p>
        مفيش بيانات كافية لحساب الفترة دي. <NotebookLink href="/#risk">جرّب مثال الخسارة</NotebookLink>
      </p>
    );
  const { line, amount, low, drawdown, real } = result;
  const min = Math.min(...line, capital),
    max = Math.max(...line, capital);
  const x = (i: number) => 8 + (i * 484) / (line.length - 1);
  const y = (v: number) => 142 - ((v - min) * 128) / (max - min || 1);
  const path = line.map((v, i) => x(i) + "," + y(v));
  const diff = amount - capital;
  return (
    <section className="replay">
      <h1>لو كنت استثمرت زمان؟</h1>
      <p>امشِ شهر بشهر. في الطريق لنفس النتيجة، كان ممكن تشوف فلوسك بتقل قد إيه؟</p>
      <div className="replay-grid">
        <div>
          <div className="between">
            <label>
              الأصل
              <select value={asset} onChange={(e) => choose(e.target.value)}>
                {choices.map((c) => (
                  <option key={c.id} value={c.id}>
                    {stocks.find((s) => s.ticker === c.id)?.name_ar ?? c.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              بداية التجربة
              <select
                value={start}
                onChange={(e) => {
                  from(+e.target.value);
                  seek(last);
                }}
              >
                {points.slice(0, -1).map((p, i) => (
                  <option key={p.date} value={i}>
                    {p.date.slice(0, 7)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <AmountControl label="مبلغ البداية" value={capital} min={1} max={100000} onChange={invest} />
          <details className="definition">
            <summary>جرّب تأثير الرسوم والتضخم</summary>
            <AmountControl
              label="رسوم شراء مرة واحدة"
              unit="%"
              step={0.1}
              value={fee}
              max={5}
              onChange={setFee}
            />
            <AmountControl
              label="تضخم سنوي مفترض"
              unit="%"
              value={inflation}
              max={50}
              onChange={setInflation}
            />
          </details>
        </div>
        <div className="jot">
          <div className="between">
            <bdi>{points[cursor].date}</bdi>
            <strong dir="ltr">{fmt(amount)} EGP</strong>
          </div>
          <p>
            {diff < 0 ? "خسارة" : diff > 0 ? "مكسب" : "من غير تغيير"} {fmt(Math.abs(diff))} ج.م من البداية
          </p>
          <svg viewBox="0 0 500 155" role="img" aria-label="تغير القيمة بالجنيه من اليسار لليمين">
            <path d={"M8 " + y(capital) + "h484"} stroke="currentColor" strokeDasharray="4 6" opacity=".6" />
            <polyline
              points={path.join(" ")}
              fill="none"
              stroke="currentColor"
              opacity=".18"
              strokeWidth="3"
            />
            <polyline
              points={path.slice(0, cursor - start + 1).join(" ")}
              fill="none"
              stroke="var(--green)"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <circle cx={x(cursor - start)} cy={y(amount)} r="7" fill="var(--ochre)" />
          </svg>
          <div dir="ltr">
            <AmountControl
              scrub
              label="شهر من البداية"
              value={cursor - start}
              max={last - start}
              unit="شهر"
              onChange={(n) => seek(start + n)}
            />
          </div>
          <p>
            لحد هنا، أقل قيمة كانت <b>{fmt(low)} ج.م</b> وأكبر هبوط من قمة سابقة كان <b>{fmt(drawdown)}٪</b>{" "}
            على أساس إقفال كل شهر.
          </p>
          {inflation > 0 && <p>بقوة شراء أول شهر، معاك {fmt(real)} ج.م.</p>}
        </div>
      </div>
      <p className="small-note">
        محاكاة بالجنيه من <bdi>{points[start].date}</bdi> لحد <bdi>{points[cursor].date}</bdi>. افترضنا
        استثمار المبلغ بالكامل، من غير ضرائب أو زكاة أو تطهير أو تكاليف غير اللي حددتها. الأداء السابق مش وعد.
      </p>
      <details className="definition">
        <summary>الأرقام دي جاية منين؟</summary>
        الأسهم المتاحة في العيّنة بأسعار معدّلة للتقسيمات والتوزيعات. اجتياز فحص دفتر دلوقتي مش دليل على وضعها
        الشرعي وقتها. عقود الذهب ومؤشر S&amp;P 500 السعري من غير توزيعات، مراجع للمقارنة بالدولار متحوّلة
        للجنيه، مش اقتراح شراء أو حكم شرعي. العينة محدودة ومش بتمثّل السوق كله.
        <p dir="ltr">{history.metadata.source}</p>
      </details>
      <NotebookLink className="book-action" href="/#risk">
        لو بعت وقت الهبوط؟
      </NotebookLink>
    </section>
  );
}
