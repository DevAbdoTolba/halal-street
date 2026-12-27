import { getIdentity } from "../../../../cursor/identity.js";
import { rsi, sma, swingLevels, type OhlcBar } from "@/lib/chart-math";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AssistBody = {
  symbol?: string;
  question?: string;
  bars?: OhlcBar[];
};

const hits = globalThis as unknown as {
  chartAssistHits?: Map<string, number[]>;
  chartAssistGlobal?: number[];
  chartAssistLlmWindow?: number[];
  chartAssistLlmDay?: number[];
};

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  return forwarded || realIp || "local";
}

function take(bucket: number[], windowMs: number, limit: number, now: number): number[] | null {
  const recent = bucket.filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) return null;
  recent.push(now);
  return recent;
}

function allow(request: Request): boolean {
  hits.chartAssistHits ??= new Map();
  const now = Date.now();
  const globalRecent = take(hits.chartAssistGlobal ?? [], 10 * 60 * 1000, 40, now);
  if (!globalRecent) return false;
  hits.chartAssistGlobal = globalRecent;
  const key = clientKey(request);
  const clientRecent = take(hits.chartAssistHits.get(key) ?? [], 10 * 60 * 1000, 8, now);
  if (!clientRecent) return false;
  hits.chartAssistHits.set(key, clientRecent);
  return true;
}

function allowLlm(): boolean {
  const now = Date.now();
  const windowRecent = take(hits.chartAssistLlmWindow ?? [], 10 * 60 * 1000, 6, now);
  if (!windowRecent) return false;
  const dayRecent = take(hits.chartAssistLlmDay ?? [], 24 * 60 * 60 * 1000, 24, now);
  if (!dayRecent) return false;
  hits.chartAssistLlmWindow = windowRecent;
  hits.chartAssistLlmDay = dayRecent;
  return true;
}

function cleanBars(input: unknown): OhlcBar[] {
  if (!Array.isArray(input)) return [];
  const bars: OhlcBar[] = [];
  for (const item of input.slice(-400)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Partial<OhlcBar>;
    if (typeof row.time !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.time)) continue;
    const open = Number(row.open);
    const high = Number(row.high);
    const low = Number(row.low);
    const close = Number(row.close);
    if (![open, high, low, close].every((value) => Number.isFinite(value) && value > 0)) continue;
    const volume = row.volume == null ? null : Number(row.volume);
    bars.push({
      time: row.time,
      open,
      high,
      low,
      close,
      volume: volume != null && Number.isFinite(volume) ? volume : null,
    });
  }
  return bars;
}

function ruleAnswer(symbol: string, question: string, bars: OhlcBar[]) {
  const closes = bars.map((bar) => bar.close);
  const last = bars[bars.length - 1];
  const ma20 = sma(closes, 20).at(-1);
  const ma50 = sma(closes, 50).at(-1);
  const rsi14 = rsi(closes, 14).at(-1);
  const levels = swingLevels(bars);
  const text = question.trim();
  const actions: string[] = [];
  if (/ma\s*20|متوسط\s*20|م\.م\s*20/i.test(text)) actions.push("ma20");
  if (/ma\s*50|متوسط\s*50|م\.م\s*50/i.test(text)) actions.push("ma50");
  if (/rsi/i.test(text)) actions.push("rsi");
  if (/حجم|volume/i.test(text)) actions.push("volume");
  if (/أخف|اخف|hide/i.test(text) && /متوسط|ma/i.test(text)) actions.push("hide-ma");
  const fmt = (value: number | null | undefined) => (value == null ? "غير متاح" : value.toFixed(2));
  const summary = [
    `قراءة تعليمية لـ ${symbol} من السلسلة المعروضة، وليست توصية شراء أو بيع.`,
    last ? `آخر سعر ظاهر: ${last.close.toFixed(2)} بتاريخ ${last.time}.` : "لا توجد نقاط كافية.",
    `متوسط 20: ${fmt(ma20)}. متوسط 50: ${fmt(ma50)}. RSI 14: ${fmt(rsi14)}.`,
    `دعم محسوب قريب: ${fmt(levels.support)}. مقاومة محسوبة قريبة: ${fmt(levels.resistance)}.`,
    "هذه مستويات وصفية من الحركة السابقة، وقد تخطئ.",
  ].join(" ");
  if (/شراء|بيع|ادخل|أدخل|هدف سعري|وقف خسارة/.test(text)) {
    return {
      answer: `${summary} لا أقدّم توصية شراء أو بيع ولا نقطة دخول. يمكنني وصف المتوسطات والدعم والمقاومة فقط.`,
      actions,
      mode: "rules",
    };
  }
  if (/شرع|حلال|ربا|ذهب/i.test(text)) {
    return {
      answer: `${summary} في الأسئلة الشرعية يكون الجواب متحفظاً: السهم يُراجع بحكم المنصة ومعيار النشاط والنسب، والذهب الحلال يُقبض يداً بيد. هذا ليس فتوى.`,
      actions,
      mode: "rules",
    };
  }
  return { answer: summary, actions, mode: "rules" };
}

export async function POST(request: Request) {
  if (!allow(request)) return Response.json({ error: "طلبات المساعد كثيرة الآن. أعد المحاولة بعد قليل." }, { status: 429 });
  const raw = await request.text();
  if (raw.length > 80_000) return Response.json({ error: "الطلب أكبر من الحد المسموح" }, { status: 413 });
  let body: AssistBody;
  try {
    body = JSON.parse(raw) as AssistBody;
  } catch {
    return Response.json({ error: "تعذر قراءة الطلب" }, { status: 400 });
  }
  const symbol = (body.symbol || "").trim().slice(0, 16);
  const question = (body.question || "").trim().slice(0, 500);
  const bars = cleanBars(body.bars);
  if (!symbol || !question) return Response.json({ error: "السؤال والرمز مطلوبان" }, { status: 400 });
  const fallback = ruleAnswer(symbol, question, bars);
  const key = process.env.OPENAI_API_KEY?.trim() ?? "";
  if (!key) {
    return Response.json({
      ...fallback,
      llm: false,
      notice: "المساعد اللغوي غير مفعّل حتى يُضاف مفتاح. الأوامر الحسابية تعمل من السلسلة المعروضة.",
    });
  }
  const identity = await getIdentity(request);
  if (!identity.verified) {
    return Response.json({
      ...fallback,
      llm: false,
      notice: "المساعد اللغوي غير متاح لهذا الطلب. الأوامر الحسابية تعمل من السلسلة المعروضة.",
    });
  }
  if (!allowLlm()) {
    return Response.json({
      ...fallback,
      llm: false,
      notice: "المساعد اللغوي وصل إلى حد الاستخدام الآن. عُرضت القراءة الحسابية فقط.",
    });
  }
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.2,
        max_tokens: 350,
        messages: [
          {
            role: "system",
            content:
              "You are an educational chart assistant for Halal Street. Answer in Arabic. Never give buy or sell recommendations, entry points, targets as advice, leverage, short selling, or gambling. Use only the supplied bars and computed figures. If asked a Sharia question, answer conservatively and say it is not a fatwa. If data is missing, say غير متاح. Remind the reader this is education only.",
          },
          {
            role: "user",
            content: JSON.stringify({ symbol, question, bars: bars.slice(-80), baseline: fallback.answer }),
          },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`LLM HTTP ${response.status}`);
    const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const answer = data.choices?.[0]?.message?.content?.trim();
    return Response.json({
      answer: answer || fallback.answer,
      actions: fallback.actions,
      mode: "llm",
      llm: true,
      notice: "للتعليم فقط، وليست توصية شراء أو بيع.",
    });
  } catch {
    return Response.json({
      ...fallback,
      llm: false,
      notice: "تعذر الوصول للمساعد اللغوي. عُرضت القراءة الحسابية فقط.",
    });
  }
}
