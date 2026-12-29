"use client";

import { useEffect, useMemo, useState } from "react";
import { Reading } from "./Reading";
import { readings } from "@/lib/readings";
import { track } from "@/lib/analytics-client";
import { GLOSSARY, glossaryHaystack, type GlossaryCategory, type GlossaryTone } from "@/lib/glossary";

const FILTERS: Array<{ id: "all" | GlossaryCategory; label: string }> = [
  { id: "all", label: "الكل" },
  { id: "faith", label: "حلال وحرام" },
  { id: "market", label: "البورصة والأسهم" },
  { id: "money", label: "إدارة الفلوس" },
];

function RichText({ text }: { text: string }) {
  const parts = text.split(/(\[\[(?:halal|haram|rule):[^\]]+\]\])/g);
  return (
    <>
      {parts.map((part, index) => {
        const match = part.match(/^\[\[(halal|haram|rule):([^\]]+)\]\]$/);
        if (!match) return <span key={`${part}-${index}`}>{part}</span>;
        const tone = match[1] as GlossaryTone;
        return (
          <mark className={`kw ${tone}`} key={`${match[2]}-${index}`}>
            {match[2]}
          </mark>
        );
      })}
    </>
  );
}

function verdictClass(verdict: string): string {
  if (verdict === "حلال") return "halal";
  if (verdict === "حرام") return "haram";
  return "rule";
}

export function Glossary() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | GlossaryCategory>("all");
  useEffect(() => {
    const needle = query.trim();
    if (needle.length < 2) return;
    const timer = window.setTimeout(() => track("glossary_search", { q: needle.slice(0, 24) }), 600);
    return () => window.clearTimeout(timer);
  }, [query]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return GLOSSARY.filter((term) => {
      if (filter !== "all" && term.category !== filter) return false;
      if (!needle) return true;
      return glossaryHaystack(term).includes(needle);
    });
  }, [filter, query]);

  return (
    <section className="glossary">
      <div className="page-head">
        <div>
          <p className="eyebrow">دفتر</p>
          <h1>القاموس المالي</h1>
        </div>
      </div>
      <p className="lede">كلمة عربية، ومقابلها الإنجليزي، وحكم مختصر من غير محاضرة.</p>
      <input
        className="glossary-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="ابحث بالعربي أو English"
        aria-label="بحث في القاموس"
      />
      <div className="chips" role="tablist" aria-label="تصفية القاموس">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            className={filter === item.id ? "on" : ""}
            type="button"
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="hint">{rows.length} مصطلح</p>
      <div className="glossary-grid">
        {rows.map((term) => (
          <article className="glossary-card" key={term.id}>
            <div className="glossary-top">
              <h2>{term.ar}</h2>
              <span className="en-badge">{term.en}</span>
              {term.verdict && <span className={`verdict ${verdictClass(term.verdict)}`}>{term.verdict}</span>}
            </div>
            <p>
              <RichText text={term.explain} />
            </p>
            <p className="example">{term.example}</p>
            {readings[term.id] && (
              <details className="definition">
                <summary>اقتباس ومصدر</summary>
                <Reading term={term.id} />
              </details>
            )}
          </article>
        ))}
      </div>
      {rows.length === 0 && <p className="hint">مفيش مصطلح مطابق للبحث ده.</p>}
    </section>
  );
}
