"use client";

import { PriceTrail } from "@/components/PriceTrail";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, GraduationCap, Minus, Plus, Wallet } from "lucide-react";
import { track } from "@/lib/analytics-client";
import { eligible } from "@/lib/criteria";
import type { Stock } from "@/lib/types";
import type { PaperPayload } from "@/lib/paper";
import { accountValue, previewOrder, quantity, type Side } from "@/lib/training";
import { NotebookLink } from "./NotebookHeader";
import {
  ChooseCompany,
  CompanyLine,
  Exposure,
  Money,
  num,
  PracticeAccount,
  PriceExperiment,
} from "./TrainingViews";

type Order = { ticker: string; side: Side; qty: number; price: number };
type Props = { stocks: Stock[]; ticker?: string; scene?: string };

export function PaperTrade({ stocks, ticker = "", scene = "" }: Props) {
  const [paper, setPaper] = useState<PaperPayload | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<{ key: string; input: string } | null>(null);
  const [review, setReview] = useState<Order | null>(null);
  const [receipt, setReceipt] = useState<Order | null>(null);
  const [reload, retry] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const byTicker = useMemo(() => new Map(stocks.map((s) => [s.ticker, s])), [stocks]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError("");
      try {
        const res = await fetch("/api/paper", { signal: controller.signal });
        const data = await res.json();
        if (!res.ok) throw new Error();
        setPaper(data);
      } catch {
        if (!controller.signal.aborted) setError("مش قادرين نفتح حساب التدريب.");
      }
    }
    void load();
    return () => controller.abort();
  }, [reload]);

  const current = byTicker.get(ticker);
  const held = paper?.positions.find((p) => p.ticker === ticker)?.shares ?? 0;
  const selling = scene === "sell" || scene.endsWith("-sell");
  const side: Side = selling ? "sell" : "buy";
  const verb = selling ? "البيع" : "الشراء";
  const base = "#paper/" + ticker;
  const edit = base + (selling ? "/sell" : "");
  const selectable = stocks.filter(
    (s) =>
      (s.financials.price_egp ?? 0) > 0 &&
      (selling ? paper?.positions.some((p) => p.ticker === s.ticker) : eligible(s)),
  );
  const canTrade = selectable.some((s) => s.ticker === ticker);
  const price = current?.financials.price_egp ?? 0;
  const values = paper ? accountValue(paper, byTicker) : null;
  const cash = paper?.cash_egp ?? 0;
  const single = previewOrder(cash, values?.total ?? null, held, price, 1, side);
  const max = single.max;
  const input = draft?.key === edit ? draft.input : String(Math.min(10, max) || 1);
  const qty = quantity(input);
  const order = qty === 1 ? single : previewOrder(cash, values?.total ?? null, held, price, qty, side);
  const view = scene.startsWith("account")
    ? "account"
    : scene === "done" && receipt?.ticker === ticker
      ? "done"
      : scene.startsWith("pick") || !current || !canTrade
        ? "pick"
        : scene.startsWith("review") &&
            review?.ticker === ticker &&
            review.side === side &&
            review.qty === qty &&
            order.valid
          ? "review"
          : "edit";
  const back =
    view === "review"
      ? edit
      : view === "pick" && ticker && canTrade
        ? edit
        : view === "account" && ticker
          ? edit
          : "";
  const page = paper ? view : "loading";
  useEffect(() => {
    setError("");
    stage.current?.focus({ preventScroll: true });
  }, [page, ticker]);

  function setQty(next: string) {
    setReview(null);
    setDraft({ key: edit, input: next });
    setError("");
  }

  async function submit(reset = false) {
    if (busy || !paper) return;
    if (!reset && (!review || view !== "review" || !order.valid || !canTrade || review.price !== price))
      return;
    const origin = location.hash;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/paper", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          reset ? { action: "reset" } : { ticker, side, shares: qty, expectedPrice: price },
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "العملية ماتسجّلتش.");
        return;
      }
      setPaper(data);
      setReview(null);
      setDraft(null);
      setReceipt(reset ? null : review);
      if (!reset) track("paper_trade", { side });
      if (location.hash === origin) location.replace(reset ? "#paper" : base + "/done");
    } catch {
      setError("الاتصال اتقطع. راجع سجل العمليات قبل ما تجرّب تاني.");
    } finally {
      setBusy(false);
    }
  }

  if (!paper)
    return (
      <div className="train-status" role="status">
        {error || "بنفتح حساب التدريب…"}
        {error && (
          <button className="book-link" onClick={() => retry((n) => n + 1)}>
            حاول تاني
          </button>
        )}
      </div>
    );

  const issue = !qty
    ? "اكتب عدد صحيح أكبر من صفر"
    : selling
      ? "معاك " + num(held) + " سهم بس"
      : max
        ? "تقدر تشتري لحد " + num(max) + " سهم"
        : "الكاش مش كفاية لسهم واحد";
  const rangeQty = Math.min(max, Math.max(1, qty));
  return (
    <section className="training-flow">
      <div className="train-top">
        {back ? (
          <a href={back}>
            <ArrowRight size={19} />
            {view === "review" ? "تعديل" : "رجوع"}
          </a>
        ) : (
          <span>
            <GraduationCap size={22} />
            تداول تدريبي
          </span>
        )}
        {view === "account" ? (
          <a href="#screener">السوق التدريبي</a>
        ) : (
          <a href={base + (selling ? "/account-sell" : "/account")}>
            <Wallet size={18} />
            حسابي
          </a>
        )}
      </div>
      {error && (
        <p className="train-error" role="alert">
          {error}
        </p>
      )}
      <div className="train-stage" key={view + "-" + ticker} tabIndex={-1} ref={stage}>
        {view === "pick" && <ChooseCompany stocks={selectable} selling={selling} />}
        {view === "account" && (
          <PracticeAccount
            stocks={byTicker}
            values={values}
            paper={paper}
            busy={busy}
            reset={() => void submit(true)}
          />
        )}
        {view === "edit" && current && (
          <>
            <CompanyLine stock={current} selected href={base + (selling ? "/pick-sell" : "/pick")} />
            <PriceTrail ticker={current.ticker} />
            {held > 0 && eligible(current) && (
              <nav aria-label="نوع العملية" className="train-tabs" data-selling={selling}>
                <a href={base} aria-current={!selling ? "page" : undefined}>
                  شراء
                </a>
                <a href={base + "/sell"} aria-current={selling ? "page" : undefined}>
                  بيع
                </a>
              </nav>
            )}
            <div className="train-amount">
              <h1 id="train-question">{selling ? "هتبيع كام سهم؟" : "هتشتري كام سهم؟"}</h1>
              <div className="train-stepper" dir="ltr">
                <button
                  aria-label="قلّل سهم"
                  disabled={qty <= 1}
                  onClick={() => setQty(String(Math.min(max, qty - 1)))}
                >
                  <Minus />
                </button>
                <input
                  inputMode="numeric"
                  maxLength={10}
                  aria-labelledby="train-question"
                  aria-invalid={!order.valid}
                  value={input}
                  style={{ fontSize: input.length > 4 ? "clamp(22px,5vw,32px)" : undefined }}
                  onChange={(e) => setQty(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "ArrowUp" && qty < max) setQty(String(qty + 1));
                    if (e.key === "ArrowDown" && qty > 1) setQty(String(qty - 1));
                  }}
                />
                <button aria-label="زوّد سهم" disabled={qty >= max} onClick={() => setQty(String(qty + 1))}>
                  <Plus />
                </button>
              </div>
              {max > 1 && (
                <div className="train-range">
                  <input
                    aria-label="عدد الأسهم"
                    type="range"
                    min={1}
                    max={max}
                    value={rangeQty}
                    style={{ backgroundSize: ((rangeQty - 1) * 100) / (max - 1) + "% 6px,100% 6px" }}
                    onChange={(e) => setQty(e.target.value)}
                  />
                  <div className="train-scale">
                    <span>1</span>
                    <span>{num(max)} سهم</span>
                  </div>
                </div>
              )}
            </div>
            <div className="train-ticket" role="status" aria-atomic="true">
              {order.valid ? (
                <>
                  <div>
                    <span>{selling ? "هتستلم" : "هتدفع"}</span>
                    <Money value={order.amount} live />
                  </div>
                  <div>
                    <span>الكاش بعد {verb}</span>
                    <Money value={order.after} live />
                  </div>
                </>
              ) : (
                <span className="train-error">{issue}</span>
              )}
            </div>
            <button
              className="book-action"
              disabled={!order.valid || busy}
              onClick={() => {
                setReview({ price, qty, side, ticker });
                location.hash = base + (selling ? "/review-sell" : "/review");
              }}
            >
              راجع {verb} <ArrowLeft size={21} />
            </button>
          </>
        )}
        {view === "review" && review && (
          <>
            <h1>فلوسك بعد {verb}</h1>
            <p className="train-stock-name">{current?.name_ar}</p>
            <div className="train-equation">
              <bdi dir="ltr">
                {num(qty)} × {num(price)}
              </bdi>{" "}
              = <Money value={order.amount} />
            </div>
            <Exposure order={order} ticker={ticker} total={values?.total ?? null} />
            {held > 0 && (
              <p className="train-holding">
                كان معاك {num(held)} سهم، {selling ? "هتبيع" : "هتزوّد"} {num(qty)}.
              </p>
            )}
            {order.weight === null && <p>مش قادرين نحسب النسبة عشان فيه سعر ناقص.</p>}
            <PriceExperiment total={values?.total ?? null} value={order.value} ticker={ticker} />
            {review.price !== price ? (
              <a className="book-action" href={edit}>
                السعر اتغيّر، راجع الكمية
              </a>
            ) : (
              <button className="book-action" disabled={busy} onClick={() => void submit()}>
                {busy ? "بنسجّل…" : "تأكيد " + verb + " الافتراضي"}
              </button>
            )}
          </>
        )}
        {view === "done" && receipt && (
          <div className="train-done">
            <div className="train-check">
              <Check size={40} />
            </div>
            <h1 role="status">تمّ {receipt.side === "buy" ? "الشراء" : "البيع"} الافتراضي</h1>
            <p>
              {num(receipt.qty)} سهم في {ticker} بمبلغ <Money value={receipt.qty * receipt.price} />
            </p>
            <div className="train-ticket">
              <div>
                <span>الكاش دلوقتي</span>
                <Money value={cash} />
              </div>
              <div>
                <span>أسهمك في {ticker}</span>
                <b>{num(held)} سهم</b>
              </div>
            </div>
            {held > 0 && (
              <>
                <h2>جرّب تغيّر السعر</h2>
                <PriceExperiment
                  total={values?.total ?? null}
                  full
                  value={held * receipt.price}
                  ticker={ticker}
                />
              </>
            )}
            <NotebookLink href="/#risk" className="book-action">
              إزاي أقلّل الخسارة؟ <ArrowLeft size={20} />
            </NotebookLink>
            <a className="book-link" href="#screener">شوف رصيدك في السوق</a>
            <a className="train-again" href={base}>
              عملية تانية
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
