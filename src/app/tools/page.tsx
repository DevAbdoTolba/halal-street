"use client";

import { moveScreen } from "@/lib/motion";
import { useEffect, useState } from "react";
import { StartupStatus } from "@/components/StartupStatus";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  BookOpenText,
  Calculator,
  ChartCandlestick,
  ChevronLeft,
  Coins,
  GraduationCap,
  History,
  HandCoins,
  Library,
  PieChart,
  Scale,
  Search,
  Sprout,
  Wallet,
} from "lucide-react";
import { NotebookHeader, NotebookLink } from "@/components/NotebookHeader";

const FinancialTools = dynamic(() => import("@/components/DaftarApp").then((m) => m.DaftarApp), {
  loading: () => <StartupStatus label="بنفتح الأداة…" />,
});

const groups = [
  {
    title: "خطّط لفلوسك",
    items: [
      ["path", "تقسيم الدخل", PieChart],
      ["finance", "حاسبة التمويل", Calculator],
      ["retire", "التقاعد الحلال", Sprout],
    ],
  },
  {
    title: "اتعلّم",
    items: [
      ["library", "المكتبة ووصية المدير المالي", Library],
      ["glossary", "القاموس المالي", BookOpenText],
      ["time", "لو كنت استثمرت زمان؟", History],
      ["paper", "تداول تدريبي", GraduationCap],
    ],
  },
  {
    title: "تابع استثماراتك",
    items: [
      ["portfolio", "المحفظة", Wallet],
      ["screener", "فحص الأسهم", Search],
      ["market", "السوق والرسوم", ChartCandlestick],
      ["gold", "الذهب", Coins],
    ],
  },
  {
    title: "الزكاة والتطهير",
    items: [
      ["zakat", "حاسبة الزكاة", HandCoins],
      ["purify", "تطهير الأرباح", Scale],
    ],
  },
] as const;
const tools = groups.flatMap((group) => [...group.items]);

export default function ToolsPage() {
  const [hash, setHash] = useState<string | null>(null);
  useEffect(() => {
    const navigate = (event?: HashChangeEvent) => {
      if (location.hash === "#path") {
        location.replace("/#split");
        return;
      }
      const next = location.hash.slice(1);
      if (event) moveScreen(() => setHash(next));
      else setHash(next);
    };
    navigate();
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const [route, ticker, scene] = (hash ?? "").split("/");
  const tool = tools.find(([id]) => id === route);
  return (
    <div className="notebook-app">
      <NotebookHeader
        section={
          ["screener", "portfolio", "market", "paper", "gold", "time"].includes(route) ? "market" : "tools"
        }
      />
      {hash === null ? <StartupStatus label="بنفتح الأدوات…" /> : tool ? (
        <>
          {route !== "paper" && route !== "screener" && (
            <div className="tool-back book-width">
              <a className="book-link" href="#all">
                <ArrowRight />
                كل الأدوات
              </a>
              <NotebookLink className="book-link" href="/#journey">
                ارجع لرحلتي
              </NotebookLink>
            </div>
          )}
          {tool[0] !== "path" && <FinancialTools tool={tool[0]} ticker={ticker} scene={scene} />}
        </>
      ) : (
        <main className="journal book-width">
          <h1>الأدوات</h1>
          <p className="lesson">
            قبل ما تستثمر، احسب مصاريفك الأساسية وشوف المبلغ اللي محتاج تسيبه للطوارئ. تقدر تبدأ من «تقسيم
            الدخل».
          </p>
          <div className="tool-index">
            {groups.map((group) => (
              <section key={group.title}>
                <h2>{group.title}</h2>
                {group.items.map(([id, label, Icon]) => (
                  <a key={id} href={id === "path" ? "/#split" : `#${id}`}>
                    <Icon />
                    {label}
                    <ChevronLeft />
                  </a>
                ))}
              </section>
            ))}
          </div>
        </main>
      )}
    </div>
  );
}
