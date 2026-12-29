"use client";

// A full document navigation unloads any replay script from /tools before balances appear.
/* eslint-disable @next/next/no-html-link-for-pages */

import { BookOpen, Map as JourneyMap, LayoutGrid, ChartNoAxesCombined, Moon, Settings, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import Image from "next/image";

type Section = "home" | "journey" | "tools" | "market";

export function NotebookHeader({ section, settings }: { section: Section; settings?: () => void }) {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    try {
      const theme = localStorage.getItem("egx-theme") === "dark" ? "dark" : "light";
      setDark(theme === "dark");
      document.documentElement.dataset.theme = theme;
    } catch { /* The color switch still works without storage. */ }
  }, []);

  function toggle() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try { localStorage.setItem("egx-theme", theme); } catch { /* Session only. */ }
  }

  return (
    <header className="book-header">
      <div className="book-width">
        <a className="book-logo" href="/#home" aria-label="دفتر">
          <Image src="/icon.svg" width={41} height={41} alt="" unoptimized />دفتر
        </a>
        <nav aria-label="التنقل الرئيسي">
          <a href="/#home" aria-current={section === "home" ? "page" : undefined}><BookOpen />دفتري</a>
          <a href="/#journey" aria-current={section === "journey" ? "page" : undefined}><JourneyMap />رحلتي</a>
          <a href="/tools#screener" aria-current={section === "market" ? "page" : undefined}><ChartNoAxesCombined />السوق</a>
          <a href="/tools#all" aria-current={section === "tools" ? "page" : undefined}><LayoutGrid />الأدوات</a>
        </nav>
        <div className="book-utils">
          <button type="button" className="round" onClick={toggle} aria-label={dark ? "الوضع الفاتح" : "الوضع الداكن"}>
            {dark ? <Sun /> : <Moon />}
          </button>
          {settings ? <button type="button" className="round" onClick={settings} aria-label="إعدادات الدفتر"><Settings /></button>
            : <a href="/#settings" className="round" aria-label="إعدادات الدفتر"><Settings /></a>}
        </div>
      </div>
    </header>
  );
}

// Leaving /tools must unload third-party scripts before rendering financial data.
export function NotebookLink({href, className, children}: {
  href: string; className?: string; children: React.ReactNode;
}) {
  return <a href={href} className={className}>{children}</a>;
}
