import { rsi, sma, swingLevels, type OhlcBar } from "@/lib/chart-math";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AssistBody = {
  symbol?: string;
  question?: string;
  bars?: OhlcBar[];
};

const hits = globalThis as unknown as { chartAssistHits?: Map<string, number[]> };

function clientKey(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function allow(request: Request): boolean {
  hits.chartAssistHits ??= new Map();
  const key = clientKey(request);
  const now = Date.now();
  const recent = (hits.chartAssistHits.get(key) ?? []).filter((stamp) => now - stamp < 10 * 60 * 1000);
  if (recent.length >= 30) {
    hits.chartAssistHits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.chartAssistHits.set(key, recent);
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
  const body = (await request.json()) as AssistBody;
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
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.2,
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
