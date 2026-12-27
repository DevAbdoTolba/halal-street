"use client";

import { FormEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import {
  formatPledgeDate,
  isValidPledgeName,
  type LegalPledge,
  writeLegalPledge,
} from "@/lib/legal-pledge";

type LegalGateProps = {
  mode: "sign" | "review";
  pledge: LegalPledge | null;
  onSigned: (pledge: LegalPledge) => void;
  onClose: () => void;
};

export function LegalGate({ mode, pledge, onSigned, onClose }: LegalGateProps) {
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [leaving, setLeaving] = useState(false);
  const valid = isValidPledgeName(name);
  const reviewing = mode === "review" && pledge;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!reviewing) inputRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [reviewing]);

  const dismiss = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onClose, 180);
  }, [leaving, onClose]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && reviewing) dismiss();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reviewing, dismiss]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (reviewing || !valid || leaving) return;
    const saved = writeLegalPledge(name);
    setLeaving(true);
    window.setTimeout(() => onSigned(saved), 180);
  }

  return (
    <div
      className={`legal-gate ${leaving ? "leaving" : ""}`}
      role="presentation"
      onMouseDown={(event) => {
        if (reviewing && event.target === event.currentTarget) dismiss();
      }}
    >
      <section className="legal-card" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <p className="eyebrow">إقرار وإخلاء مسؤولية قانوني</p>
        <h1 id={titleId}>قبل الدخول إلى دفتر</h1>

        <form onSubmit={submit}>
          <p className="pledge-line">
            <span>أُقرّ أنا /</span>
            {reviewing ? (
              <strong className="pledge-signed-name">{pledge.name}</strong>
            ) : (
              <input
                ref={inputRef}
                className="pledge-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="اكتب اسمك الكامل هنا"
                autoComplete="name"
                maxLength={80}
                aria-label="الاسم الكامل"
              />
            )}
            <span>بكامل إرادتي وأهليتي، قبل استخدام منصة «دفتر»، بما يلي:</span>
          </p>

          <ul className="legal-clauses">
            <li>
              <strong>أداة تعليمية وتبسيطية فقط:</strong> هذا الموقع واجهة تعليمية وتوعوية مجانية تهدف فقط لتبسيط المفاهيم المالية ومساعدتك على تنظيم أموالك بعقلانية بعيداً عن العشوائية والتسرّع في اتخاذ القرارات.
            </li>
            <li>
              <strong>بيانات غير رسمية ومُعدّة بالذكاء الاصطناعي:</strong> أُقرّ بعلمي التام بأن جميع البيانات والحسابات والتحليلات والتصنيفات المعروضة في الموقع أُعدّت بمساعدة أدوات{" "}
              <mark className="legal-warn">الذكاء الاصطناعي</mark> ومن مصادر غير رسمية، وأنها{" "}
              <mark className="legal-critical">تحتمل الخطأ أو النقص أو عدم التحديث بنسبة كبيرة</mark> ولا تُضمن دقتها أو صحتها بنسبة 100% بأي حال.
            </li>
            <li>
              <strong className="legal-warn-text">ليست نصيحة استثمارية أو فتوى رسمية:</strong> لا يُعدّ أي محتوى على المنصة استشارة مالية أو توصية بيع أو شراء أو فتوى شرعية رسمية، ولا يجوز الاعتماد عليه منفرداً في اتخاذ أي قرار مالي دون الرجوع للمصادر الرسمية وأهل الاختصاص.
            </li>
            <li>
              <strong>لا توجد تعاملات مالية على الموقع:</strong> لا يستقبل الموقع أي أموال أو تحويلات أو بيانات بنكية، ولا يتم عبره أي تداول حقيقي.
            </li>
            <li>
              <strong>إحصائيات استخدام مجهولة:</strong> تُجمع إحصائيات استخدام مجهولة لتحسين الموقع. عدّ الزوار لا يعتمد على ملفات تعريف ارتباط، ولا تُحفظ بيانات شخصية.
            </li>
            <li>
              <strong className="legal-critical-text">إخلاء مسؤولية تام ونهائي:</strong> أتحمّل وحدي كامل المسؤولية عن أي قرار أتخذه، وأُخلي مسؤولية القائمين على الموقع إخلاءً تاماً ونهائياً عن أي خسارة مالية أو ضرر مباشر أو غير مباشر أو ضياع منفعة أو أي تلفيات قد تنتج عن استخدام الموقع أو الاعتماد على بياناته.
            </li>
          </ul>

          {reviewing ? (
            <div className="legal-review">
              <p>
                وُقّع الإقرار باسم <strong>{pledge.name}</strong>
                <span> · {formatPledgeDate(pledge.signedAt)}</span>
              </p>
              <button className="primary legal-confirm" type="button" onClick={dismiss}>
                العودة إلى دفتر
              </button>
            </div>
          ) : (
            <button className="primary legal-confirm" type="submit" disabled={!valid}>
              أُقرّ وأوافق — دخول إلى دفتر
            </button>
          )}
        </form>
      </section>
    </div>
  );
}
