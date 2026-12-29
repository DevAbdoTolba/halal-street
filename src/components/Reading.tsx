import { ExternalLink } from "lucide-react";
import { readings } from "@/lib/readings";

export function Reading({ term }: { term: string }) {
  const item = readings[term];
  if (!item) return null;
  return (
    <figure className="reading">
      <blockquote cite={item.url} dir={item.lang === "ar" ? "rtl" : "ltr"} lang={item.lang}>
        «{item.quote}»
      </blockquote>
      <figcaption>
        <a href={item.url} target="_blank" rel="noopener noreferrer">
          اقرأ الأصل على <bdi>{item.source}</bdi> {item.lang === "en" && "(بالإنجليزي)"}
          <ExternalLink size={15} aria-hidden="true" />
        </a>
      </figcaption>
    </figure>
  );
}
