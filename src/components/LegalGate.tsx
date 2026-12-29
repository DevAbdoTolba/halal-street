"use client";

import { replayAllowed, saveReplayChoice, signalReplayConsent } from "@/lib/clarity-consent";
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
  const modal = useRef<HTMLDialogElement>(null);
  const [replay, setReplay] = useState(replayAllowed);
  const offerReplay = Boolean(typeof window !== "undefined" && window.__daftarAnalytics?.clarityId);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [leaving, setLeaving] = useState(false);
  const valid = isValidPledgeName(name);
  const reviewing = mode === "review" && pledge;

  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const dismiss = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onClose, 180);
  }, [leaving, onClose]);

  function saveReview() {
    if (!offerReplay || replay === replayAllowed()) return dismiss();
    try {
      saveReplayChoice(replay);
    } catch {
      setError("تعذّر حفظ اختيارك في المتصفح.");
      return;
    }
    if (!replay) signalReplayConsent(false);
    // A fresh document unloads replay completely after withdrawal.
    window.location.reload();
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (reviewing || !valid || leaving) return;
    let saved: LegalPledge;
    try {
      saved = writeLegalPledge(name);
      if (offerReplay) saveReplayChoice(replay);
    } catch {
      setError("تعذّر حفظ الإقرار. فعّل تخزين البيانات في المتصفح وحاول تاني.");
      return;
    }
    setLeaving(true);
    window.setTimeout(() => onSigned(saved), 180);
  }

  return (
    <dialog ref={modal} className={`legal-gate ${leaving ? "leaving" : ""}`} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); dismiss(); }}>
      <section className="legal-card">
        <div className="between">
          <p className="eyebrow">إقرار وإخلاء مسؤولية قانوني</p>
          <button type="button" className="book-link" onClick={dismiss}>{reviewing ? "إغلاق" : "رجوع للأدوات"}</button>
        </div>
        <h1 id={titleId}>قبل استخدام الأدوات المالية</h1>
        {error && <p role="alert" className="book-error">{error}</p>}

        <form onSubmit={submit}>
          <p className="pledge-line">
            <span>أُقرّ أنا /</span>
            {reviewing ? (
              <strong className="pledge-signed-name">{pledge.name}</strong>
            ) : (
              <input
                className="pledge-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="اكتب اسمك الكامل هنا"
                autoComplete="name"
                maxLength={80}
                aria-label="الاسم الكامل"
              />
            )}
            <span>بكامل إرادتي وأهليتي، قبل استخدام أدوات «الدفتر»، بما يلي:</span>
          </p>

          <ul className="legal-clauses">
            <li>
              <strong>أداة تعليمية وتبسيطية فقط:</strong> الدفتر واجهة تعليمية وتوعوية مجانية تهدف فقط لتبسيط المفاهيم المالية ومساعدتك على تنظيم أموالك بعقلانية بعيداً عن العشوائية والتسرّع في اتخاذ القرارات.
            </li>
            <li>
              <strong>بيانات غير رسمية ومُعدّة بالذكاء الاصطناعي:</strong> أُقرّ بعلمي التام بأن جميع البيانات والحسابات والتحليلات والتصنيفات المعروضة في الدفتر أُعدّت بمساعدة أدوات{" "}
              <mark className="legal-warn">الذكاء الاصطناعي</mark> ومن مصادر غير رسمية، وأنها{" "}
              <mark className="legal-critical">تحتمل الخطأ أو النقص أو عدم التحديث بنسبة كبيرة</mark> ولا تُضمن دقتها أو صحتها بنسبة 100% بأي حال.
            </li>
            <li>
              <strong className="legal-warn-text">ليست نصيحة استثمارية أو فتوى رسمية:</strong> لا يُعدّ أي محتوى في الدفتر استشارة مالية أو توصية بيع أو شراء أو فتوى شرعية رسمية، ولا يجوز الاعتماد عليه منفرداً في اتخاذ أي قرار مالي دون الرجوع للمصادر الرسمية وأهل الاختصاص.
            </li>
            <li>
              <strong>لا توجد تعاملات مالية على الدفتر:</strong> لا يستقبل الدفتر أي أموال أو تحويلات أو بيانات بنكية، ولا يتم عبره أي تداول حقيقي.
            </li>
            <li>
              <strong>إحصائيات الاستخدام</strong> بنعدّ الزيارات واستخدام الأدوات عشان نحسّن دفتر. اسمك وأرقامك المالية مش جزء من الإحصائيات.
            </li>
            <li>
              <strong className="legal-critical-text">إخلاء مسؤولية تام ونهائي:</strong> أتحمّل وحدي كامل المسؤولية عن أي قرار أتخذه، وأُخلي مسؤولية القائمين على الدفتر إخلاءً تاماً ونهائياً عن أي خسارة مالية أو ضرر مباشر أو غير مباشر أو ضياع منفعة أو أي تلفيات قد تنتج عن استخدام الدفتر أو الاعتماد على بياناته.
            </li>
          </ul>

          {offerReplay && (
            <label className="replay-choice">
              <input type="checkbox" checked={replay} onChange={e => setReplay(e.target.checked)} />
              <span>
                <strong>أسمح بتسجيل تفاعلي مع الأدوات (اختياري)</strong><br />
                Microsoft Clarity بيستخدم ملفات تعريف الارتباط وبيسجّل الضغط والتمرير مع إخفاء البيانات المالية.
                تقدر تغيّر اختيارك من «إقرار إخلاء المسؤولية».
              </span>
            </label>
          )}
          {reviewing ? (
            <div className="legal-review">
              <p>
                وُقّع الإقرار باسم <strong>{pledge.name}</strong>
                <span> · {formatPledgeDate(pledge.signedAt)}</span>
              </p>
              <button className="primary legal-confirm" type="button" onClick={saveReview}>
                {offerReplay && replay !== replayAllowed() ? "احفظ اختياري وارجع" : "العودة إلى الأداة"}
              </button>
            </div>
          ) : (
            <button className="primary legal-confirm" type="submit" disabled={!valid}>
              أُقرّ وأوافق — دخول إلى الأداة
            </button>
          )}
        </form>
      </section>
    </dialog>
  );
}
