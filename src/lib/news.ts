export type NewsItem = {
  title: string;
  source: string;
  publishedAt: string | null;
  url: string;
};

const NEWS_URL =
  "https://news.google.com/rss/search?q=%D8%A7%D9%84%D8%A8%D9%88%D8%B1%D8%B5%D8%A9+%D8%A7%D9%84%D9%85%D8%B5%D8%B1%D9%8A%D8%A9&hl=ar&gl=EG&ceid=EG:ar";

const cache = globalThis as unknown as { egxNews?: { at: number; items: NewsItem[] } };

function decode(value: string): string {
  return value
    .replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function safeUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function getMarketNews(): Promise<{ items: NewsItem[]; source: string; fetchedAt: string; note: string }> {
  if (cache.egxNews && Date.now() - cache.egxNews.at < 15 * 60 * 1000) {
    return {
      items: cache.egxNews.items,
      source: "Google News RSS",
      fetchedAt: new Date(cache.egxNews.at).toISOString(),
      note: "عناوين منشورة من مصادر إخبارية، مع اسم المصدر ووقت النشر. ليست توصية.",
    };
  }
  const response = await fetch(NEWS_URL, {
    headers: {
      "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
      Accept: "application/rss+xml, application/xml, text/xml",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`تعذر جلب الأخبار: HTTP ${response.status}`);
  const xml = await response.text();
  const items: NewsItem[] = [];
  for (const block of xml.split("<item>").slice(1)) {
    const title = decode(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "");
    const link = safeUrl(decode(block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? ""));
    const published = decode(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "");
    const source = decode(block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? "");
    if (!title || !link) continue;
    items.push({
      title,
      source: source || "مصدر غير مذكور",
      publishedAt: published || null,
      url: link,
    });
    if (items.length >= 20) break;
  }
  cache.egxNews = { at: Date.now(), items };
  return {
    items,
    source: "Google News RSS",
    fetchedAt: new Date().toISOString(),
    note: items.length
      ? "عناوين منشورة من مصادر إخبارية، مع اسم المصدر ووقت النشر. ليست توصية."
      : "لا توجد عناوين متاحة من المصدر الآن.",
  };
}
