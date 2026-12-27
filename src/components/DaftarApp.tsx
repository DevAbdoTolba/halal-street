"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { HistoryChart } from "@/components/HistoryChart";
import { Finance } from "@/components/FinanceFlow";
import { Glossary } from "@/components/Glossary";
import { LegalGate } from "@/components/LegalGate";
import { Library } from "@/components/Library";
import { MarketDesk } from "@/components/MarketDesk";
import { NotebookHome } from "@/components/NotebookHome";
import { PaperTrade } from "@/components/PaperTrade";
import { PathFlow } from "@/components/PathFlow";
import { Purify, Retire } from "@/components/PlanFlows";
import { Zakat } from "@/components/ZakatFlow";
import { RatioBar } from "@/components/RatioBar";
import {
  formatCompactEgp,
  formatEgp,
  formatNumber,
  formatPct,
  NA,
  parsePositive,
  statusLabel,
} from "@/lib/format";
import { applyAnnualZakat, cagr, SERIES, seriesValue, type ChartCurrency } from "@/lib/history-math";
import {
  aaoifiMarketCapBreach,
  computeEgx33,
  egx33AssetTestPass,
  methodologyCaption,
} from "@/lib/screening";
import type {
  HistoryFile,
  HistoryPoint,
  HoldingIntent,
  Methodology,
  PortfolioPayload,
  ShariahStatus,
  Stock,
  StocksFile,
} from "@/lib/types";
import { readLegalPledge, type LegalPledge } from "@/lib/legal-pledge";
import { track, trackPageview } from "@/lib/analytics-client";
import { migrateLegacyStorage } from "@/lib/storage-migrate";

type Tab = "home" | "path" | "screener" | "glossary" | "purify" | "zakat" | "retire" | "finance" | "library" | "portfolio" | "market";
type StockView = "table" | "sectors" | "history";
type SortKey = "name" | "status" | "price" | "yield" | "pe" | "debt";
type SortDir = "asc" | "desc";

const PRIMARY: Array<{ id: "home" | "screener" | "portfolio"; label: string }> = [
  { id: "home", label: "الدفتر" },
  { id: "screener", label: "الأسهم" },
  { id: "portfolio", label: "المحفظة" },
];

const TOOLS: Array<{ id: Exclude<Tab, "home" | "screener" | "portfolio">; label: string }> = [
  { id: "path", label: "تقسيم الدخل" },
  { id: "market", label: "السوق والرسوم" },
  { id: "zakat", label: "الزكاة" },
  { id: "purify", label: "التطهير" },
  { id: "retire", label: "التقاعد الحلال" },
  { id: "finance", label: "حاسبة التمويل" },
  { id: "glossary", label: "القاموس" },
  { id: "library", label: "المكتبة ووصية المدير المالي" },
];

const emptyPortfolio: PortfolioPayload = {
  watchlist: [],
  holdings: [],
  notes: [],
  settings: { gold_21k_egp: null, gold_24k_egp: null, usd_egp: null },
};

function stockMap(stocks: Stock[]) {
  return new Map(stocks.map((stock) => [stock.ticker, stock]));
}

function StatusMark({ status }: { status: ShariahStatus }) {
  return (
    <span className="status">
      <i className={`dot ${status}`} />
      {statusLabel(status)}
    </span>
  );
}

export function DaftarApp() {
  const [tab, setTab] = useState<Tab>("home");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [portfolioMode, setPortfolioMode] = useState<"real" | "paper">("real");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [metadata, setMetadata] = useState<StocksFile["metadata"] | null>(null);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [history, setHistory] = useState<{
    metadata: HistoryFile["metadata"];
    monthly_points: HistoryPoint[];
  } | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioPayload>(emptyPortfolio);
  const [viewerName, setViewerName] = useState("");
  const [portfolioError, setPortfolioError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [canRefresh, setCanRefresh] = useState(false);
  const [canAnalytics, setCanAnalytics] = useState(false);
  const [ownerLogin, setOwnerLogin] = useState(false);
  const [refreshNote, setRefreshNote] = useState("");
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState("بيانات إقفال 24 ديسمبر 2026");
  const [pledgeReady, setPledgeReady] = useState(false);
  const [pledge, setPledge] = useState<LegalPledge | null>(null);
  const [reviewPledge, setReviewPledge] = useState(false);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ShariahStatus>("all");
  const [egx33Only, setEgx33Only] = useState(false);
  const [sector, setSector] = useState("all");
  const [usdOnly, setUsdOnly] = useState(false);
  const [retireOnly, setRetireOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("price");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [methodology, setMethodology] = useState<Methodology>("aaoifi");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selected, setSelected] = useState<Stock | null>(null);
  const [drawerAdd, setDrawerAdd] = useState(false);
  const [purifyTicker, setPurifyTicker] = useState("");
  const [marketSymbol, setMarketSymbol] = useState("COMI");
  const [stockView, setStockView] = useState<StockView>("table");
  const toolsButtonRef = useRef<HTMLButtonElement>(null);
  const [toolsPos, setToolsPos] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => {
    if (!toolsOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setToolsOpen(false);
    }
    function onPointer(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (!target?.closest(".tools-menu") && !target?.closest(".tools-pop")) setToolsOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [toolsOpen]);

  useLayoutEffect(() => {
    if (!toolsOpen) {
      setToolsPos(null);
      return;
    }
    function placeToolsMenu() {
      const button = toolsButtonRef.current;
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const width = Math.min(280, window.innerWidth - 20);
      const left = Math.min(Math.max(10, rect.right - width), window.innerWidth - width - 10);
      setToolsPos({ top: rect.bottom + 8, left, width });
    }
    placeToolsMenu();
    window.addEventListener("resize", placeToolsMenu);
    window.addEventListener("scroll", placeToolsMenu, true);
    return () => {
      window.removeEventListener("resize", placeToolsMenu);
      window.removeEventListener("scroll", placeToolsMenu, true);
    };
  }, [toolsOpen]);

  function openTab(next: Tab) {
    setTab(next);
    setToolsOpen(false);
    trackPageview(next === "home" ? "/" : `/${next}`);
  }

  useEffect(() => {
    const saved = window.localStorage.getItem("egx-theme");
    const next = saved === "dark" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
  }, []);

  useEffect(() => {
    migrateLegacyStorage();
    setPledge(readLegalPledge());
    setPledgeReady(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const boot = await fetch("/api/bootstrap").then((res) => {
          if (!res.ok) throw new Error("تعذر تحميل البيانات الموثقة");
          return res.json();
        });
        if (cancelled) return;
        setMetadata(boot.metadata);
        setStocks(boot.stocks);
        setHistory(boot.history);
        setCanRefresh(Boolean(boot.can_refresh));
        setCanAnalytics(Boolean(boot.can_analytics));
        setOwnerLogin(Boolean(boot.owner_login));
        if (boot.refresh?.last_refreshed_at_cairo) {
          setLastUpdatedLabel(`آخر تحديث: ${boot.refresh.last_refreshed_at_cairo}`);
        } else {
          setLastUpdatedLabel("بيانات إقفال 24 ديسمبر 2026");
        }
        const port = await fetch("/api/portfolio");
        if (port.ok) {
          const data = await port.json();
          if (!cancelled) {
            setPortfolio({
              watchlist: data.watchlist ?? [],
              holdings: data.holdings ?? [],
              notes: data.notes ?? [],
              settings: data.settings ?? emptyPortfolio.settings,
            });
            setViewerName(data.viewer?.name ?? "");
          }
        } else if (!cancelled) {
          setPortfolioError("حفظ المحفظة يتطلب تسجيل الدخول.");
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "حدث خطأ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function reloadMarket() {
    const boot = await fetch("/api/bootstrap").then((res) => {
      if (!res.ok) throw new Error("تعذر تحميل البيانات");
      return res.json();
    });
    setMetadata(boot.metadata);
    setStocks(boot.stocks);
    setHistory(boot.history);
    if (boot.refresh?.last_refreshed_at_cairo) {
      setLastUpdatedLabel(`آخر تحديث: ${boot.refresh.last_refreshed_at_cairo}`);
    }
  }

  async function refreshPricesNow() {
    setRefreshing(true);
    setRefreshNote("");
    try {
      const res = await fetch("/api/refresh-prices", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "تعذر تحديث الأسعار");
      await reloadMarket();
      const skipped = Array.isArray(data.skipped) ? data.skipped.join("، ") : "";
      setRefreshNote(
        `تم تحديث ${data.updated_count ?? 0} سهمًا.${skipped ? ` تم الإبقاء على آخر سعر موثق لـ ${skipped}.` : ""}`,
      );
    } catch (err) {
      setRefreshNote(err instanceof Error ? err.message : "تعذر تحديث الأسعار");
    } finally {
      setRefreshing(false);
    }
  }

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem("egx-theme", next);
  }

  async function refreshPortfolio(response: Response) {
    const data = await response.json();
    if (!response.ok) {
      setPortfolioError(data.error || "تعذر حفظ البيانات");
      return;
    }
    setPortfolioError("");
    setPortfolio({
      watchlist: data.watchlist ?? [],
      holdings: data.holdings ?? [],
      notes: data.notes ?? [],
      settings: data.settings ?? emptyPortfolio.settings,
    });
  }

  async function saveHolding(payload: {
    ticker: string;
    shares: number;
    avg_buy_price: number;
    intent: HoldingIntent;
    zakatable_assets_egp?: number | null;
  }) {
    const res = await fetch("/api/holdings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    await refreshPortfolio(res);
  }

  const sectors = useMemo(
    () => Array.from(new Set(stocks.map((stock) => stock.sector_ar))).sort((a, b) => a.localeCompare(b, "ar")),
    [stocks],
  );

  const comparisonCount = useMemo(
    () =>
      stocks.filter(
        (stock) => stock.in_egx33_shariah && aaoifiMarketCapBreach(stock) && egx33AssetTestPass(stock),
      ).length,
    [stocks],
  );

  const advancedCount = [egx33Only, sector !== "all", usdOnly, retireOnly, methodology === "egx33"].filter(Boolean).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = stocks.filter((stock) => {
      if (statusFilter !== "all" && stock.shariah_status !== statusFilter) return false;
      if (egx33Only && !stock.in_egx33_shariah) return false;
      if (sector !== "all" && stock.sector_ar !== sector) return false;
      if (usdOnly && !stock.usd_revenue_exporter) return false;
      if (retireOnly && !stock.retirement_dividend_pick) return false;
      if (!q) return true;
      return (
        stock.ticker.toLowerCase().includes(q) ||
        stock.name_ar.includes(query.trim()) ||
        stock.name_en.toLowerCase().includes(q)
      );
    });
    const rank = { halal: 0, doubtful: 1, haram: 2 };
    const value = (stock: Stock): string | number => {
      if (sortKey === "name") return stock.ticker;
      if (sortKey === "status") return rank[stock.shariah_status];
      if (sortKey === "price") return stock.financials.price_egp ?? -1;
      if (sortKey === "yield") return stock.financials.dividend_yield_pct ?? -1;
      if (sortKey === "pe") return stock.financials.pe_ratio ?? Number.POSITIVE_INFINITY;
      return stock.aaoifi_ratios.interest_debt_to_market_cap_pct ?? Number.POSITIVE_INFINITY;
    };
    return rows.sort((a, b) => {
      const av = value(a);
      const bv = value(b);
      const cmp = typeof av === "string" && typeof bv === "string" ? av.localeCompare(bv) : Number(av) - Number(bv);
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [stocks, query, statusFilter, egx33Only, sector, usdOnly, retireOnly, sortKey, sortDir]);

  function toggleSort(next: SortKey) {
    if (sortKey === next) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(next);
      setSortDir(next === "name" || next === "status" || next === "pe" || next === "debt" ? "asc" : "desc");
    }
  }

  if (!pledgeReady) {
    return <div className="app legal-boot" />;
  }

  if (!pledge) {
    return (
      <div className="app">
        <LegalGate
          mode="sign"
          pledge={null}
          onSigned={(saved) => {
            setPledge(saved);
            window.dispatchEvent(new Event("daftar-legal-signed"));
            track("disclaimer_accepted");
          }}
          onClose={() => undefined}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="app">
        <div className="main muted">جاري تحميل البيانات الموثقة...</div>
      </div>
    );
  }

  if (error || !metadata || !history) {
    return (
      <div className="app">
        <div className="main error">{error || "البيانات غير متاحة"}</div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="topnav">
        <button className="brand" type="button" onClick={() => openTab("home")}>
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32">
              <rect x="7" y="4" width="18" height="24" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M11 12h10M11 17h10M11 22h6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <span>
            دفتر
            <small>Daftar</small>
          </span>
        </button>
        <nav className="nav-tabs">
          {PRIMARY.map((item) => (
            <button
              key={item.id}
              className={`nav-tab ${tab === item.id || (item.id === "portfolio" && tab === "portfolio") ? "active" : ""}`}
              onClick={() => {
                if (item.id === "portfolio") setPortfolioMode("real");
                openTab(item.id);
              }}
              type="button"
            >
              {item.label}
            </button>
          ))}
          <div className="tools-menu">
            <button
              ref={toolsButtonRef}
              className={`nav-tab ${TOOLS.some((item) => item.id === tab) ? "active" : ""}`}
              type="button"
              aria-expanded={toolsOpen}
              aria-haspopup="menu"
              onClick={() => setToolsOpen((open) => !open)}
            >
              الأدوات ▾
            </button>
            {toolsOpen && toolsPos && createPortal(
              <div
                className="tools-pop"
                role="menu"
                style={{ top: toolsPos.top, left: toolsPos.left, width: toolsPos.width }}
              >
                {TOOLS.map((item) => (
                  <button
                    key={item.id}
                    className={tab === item.id ? "on" : ""}
                    type="button"
                    role="menuitem"
                    onClick={() => openTab(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>,
              document.body,
            )}
          </div>
        </nav>
        <div className="nav-utils">
          <span className="stamp">{lastUpdatedLabel}</span>
          {canRefresh && (
            <button className="quiet" onClick={() => void refreshPricesNow()} type="button" disabled={refreshing}>
              {refreshing ? "جارٍ التحديث" : "تحديث"}
            </button>
          )}
          {(canAnalytics || ownerLogin) && (
            <Link className="quiet" href="/analytics">
              الإحصائيات
            </Link>
          )}
          <button className="quiet" onClick={toggleTheme} type="button">
            {theme === "light" ? "داكن" : "فاتح"}
          </button>
        </div>
      </header>

      <main className="main">
        {refreshNote && <p className="hint">{refreshNote}</p>}

        {tab === "home" && (
          <NotebookHome
            stocks={stocks}
            portfolio={portfolio}
            gold21={metadata.gold_21k_egp_per_gram}
            onSplit={() => openTab("path")}
            onPortfolio={() => {
              setPortfolioMode("real");
              openTab("portfolio");
            }}
            onStocks={() => openTab("screener")}
            onZakat={() => openTab("zakat")}
            onPurify={() => openTab("purify")}
            onCharts={() => {
              setMarketSymbol("COMI");
              openTab("market");
            }}
            onGold={() => {
              setMarketSymbol("XAUUSD");
              openTab("market");
            }}
            onPaper={() => {
              setPortfolioMode("paper");
              openTab("portfolio");
            }}
            onLibrary={() => openTab("library")}
            onGlossary={() => openTab("glossary")}
          />
        )}

        {tab === "path" && (
          <PathFlow
            onZakat={() => openTab("zakat")}
            onScreener={() => openTab("screener")}
            onPaper={() => {
              setPortfolioMode("paper");
              openTab("portfolio");
            }}
            onTools={() => setToolsOpen(true)}
          />
        )}
        {tab === "glossary" && <Glossary />}

        {tab === "screener" && (
          <div className="page-head">
            <div>
              <p className="eyebrow">فحص موثق</p>
              <h1>الأسهم</h1>
            </div>
          </div>
        )}
        {tab === "screener" && (
          <div className="segment" style={{ marginBottom: 12 }}>
            <button className={stockView === "table" ? "on" : ""} type="button" onClick={() => { track("screener_filter", { view: "table" }); setStockView("table"); }}>
              جدول الأسهم
            </button>
            <button className={stockView === "sectors" ? "on" : ""} type="button" onClick={() => { track("screener_filter", { view: "sectors" }); setStockView("sectors"); }}>
              خريطة القطاعات
            </button>
            <button className={stockView === "history" ? "on" : ""} type="button" onClick={() => { track("screener_filter", { view: "history" }); setStockView("history"); }}>
              الأداء التاريخي
            </button>
          </div>
        )}
        {tab === "screener" && stockView === "history" && <HistoryView history={history} />}
        {tab === "screener" && stockView === "sectors" && (
          <SectorMap
            stocks={stocks}
            onPick={(next) => {
              setSector(next);
              setStockView("table");
            }}
          />
        )}
        {tab === "screener" && stockView === "table" && (
          <Screener
            stocks={filtered}
            sectors={sectors}
            query={query}
            setQuery={setQuery}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            egx33Only={egx33Only}
            setEgx33Only={setEgx33Only}
            sector={sector}
            setSector={setSector}
            usdOnly={usdOnly}
            setUsdOnly={setUsdOnly}
            retireOnly={retireOnly}
            setRetireOnly={setRetireOnly}
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={toggleSort}
            methodology={methodology}
            setMethodology={setMethodology}
            comparisonCount={comparisonCount}
            advancedOpen={advancedOpen}
            setAdvancedOpen={setAdvancedOpen}
            advancedCount={advancedCount}
            onOpen={(stock) => {
              setDrawerAdd(false);
              setSelected(stock);
            }}
            onQuickAdd={(stock) => {
              setDrawerAdd(true);
              setSelected(stock);
            }}
          />
        )}
        {tab === "purify" && <Purify stocks={stocks} initialTicker={purifyTicker} />}
        {tab === "zakat" && (
          <Zakat
            metadata={metadata}
            stocks={stocks}
            portfolio={portfolio}
            onSaveSettings={async (payload) => {
              const res = await fetch("/api/settings", {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(payload),
              });
              await refreshPortfolio(res);
            }}
          />
        )}
        {tab === "retire" && <Retire stocks={stocks} usdRate={metadata.usd_egp_rate} />}
        {tab === "finance" && <Finance usdRate={metadata.usd_egp_rate} />}
        {tab === "library" && <Library stocks={stocks} />}
        {tab === "market" && (
          <MarketDesk
            stocks={stocks}
            initialSymbol={marketSymbol}
            goldLocal={{
              gold_24k_egp_per_gram: metadata.gold_24k_egp_per_gram,
              gold_21k_egp_per_gram: metadata.gold_21k_egp_per_gram,
              usd_egp_rate: metadata.usd_egp_rate,
            }}
          />
        )}
        {tab === "portfolio" && (
          <PortfolioView
            stocks={stocks}
            initialMode={portfolioMode}
            portfolio={portfolio}
            viewerName={viewerName}
            error={portfolioError}
            onWatch={async (ticker, on) => {
              const res = on
                ? await fetch("/api/watchlist", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ ticker }),
                  })
                : await fetch(`/api/watchlist?ticker=${ticker}`, { method: "DELETE" });
              await refreshPortfolio(res);
            }}
            onHold={saveHolding}
            onRemoveHold={async (ticker) => {
              const res = await fetch(`/api/holdings?ticker=${ticker}`, { method: "DELETE" });
              await refreshPortfolio(res);
            }}
            onNote={async (ticker, body) => {
              const res = await fetch("/api/notes", {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ ticker, body }),
              });
              await refreshPortfolio(res);
            }}
          />
        )}
      </main>

      {selected && (
        <StockDrawer
          key={`${selected.ticker}-${drawerAdd ? "add" : "view"}`}
          stock={selected}
          methodology={methodology}
          startAdding={drawerAdd}
          watched={portfolio.watchlist.includes(selected.ticker)}
          note={portfolio.notes.find((item) => item.ticker === selected.ticker)?.body ?? ""}
          onClose={() => {
            setSelected(null);
            setDrawerAdd(false);
          }}
          onWatch={async () => {
            const res = await fetch("/api/watchlist", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ ticker: selected.ticker }),
            });
            await refreshPortfolio(res);
          }}
          onHold={async (shares, avg, intent) => {
            await saveHolding({
              ticker: selected.ticker,
              shares,
              avg_buy_price: avg,
              intent,
            });
          }}
          onPurify={() => {
            setPurifyTicker(selected.ticker);
            setSelected(null);
            openTab("purify");
          }}
          onChart={() => {
            setMarketSymbol(selected.ticker);
            setSelected(null);
            openTab("market");
          }}
          onNote={async (body) => {
            const res = await fetch("/api/notes", {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ ticker: selected.ticker, body }),
            });
            await refreshPortfolio(res);
          }}
        />
      )}

      <footer className="footer">
        دفتر · بيانات إقفال 24 ديسمبر 2026 من مصادر سوق عامة، مع تحديث أسعار Yahoo Finance بتأخر يقارب 15 دقيقة.
        التحديث التلقائي يوم الأحد–الخميس عند 10:05 و14:35 بتوقيت القاهرة. للاستخدام الشخصي والفحص، وليست توصية وساطة.
        القيم غير المتوفرة تظهر «غير متاح».
        {viewerName ? ` المستخدم: ${viewerName}.` : ""}
        {" "}
        <button className="footer-link" type="button" onClick={() => setReviewPledge(true)}>
          إقرار إخلاء المسؤولية
        </button>
      </footer>
      {reviewPledge && (
        <LegalGate
          mode="review"
          pledge={pledge}
          onSigned={() => undefined}
          onClose={() => setReviewPledge(false)}
        />
      )}
    </div>
  );
}

function SortHead({
  label,
  column,
  sortKey,
  sortDir,
  onSort,
  numeric,
}: {
  label: string;
  column: SortKey;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  numeric?: boolean;
}) {
  return (
    <th className={`sortable ${numeric ? "num" : ""}`} onClick={() => onSort(column)}>
      {label}
      <span className="arrow">{sortKey === column ? (sortDir === "asc" ? "↑" : "↓") : ""}</span>
    </th>
  );
}

function Screener(props: {
  stocks: Stock[];
  sectors: string[];
  query: string;
  setQuery: (value: string) => void;
  statusFilter: "all" | ShariahStatus;
  setStatusFilter: (value: "all" | ShariahStatus) => void;
  egx33Only: boolean;
  setEgx33Only: (value: boolean) => void;
  sector: string;
  setSector: (value: string) => void;
  usdOnly: boolean;
  setUsdOnly: (value: boolean) => void;
  retireOnly: boolean;
  setRetireOnly: (value: boolean) => void;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  methodology: Methodology;
  setMethodology: (value: Methodology) => void;
  comparisonCount: number;
  advancedOpen: boolean;
  setAdvancedOpen: (value: boolean) => void;
  advancedCount: number;
  onOpen: (stock: Stock) => void;
  onQuickAdd: (stock: Stock) => void;
}) {
  useEffect(() => {
    const needle = props.query.trim();
    if (needle.length < 2) return;
    const timer = window.setTimeout(() => track("screener_filter", { q: needle.slice(0, 24) }), 600);
    return () => window.clearTimeout(timer);
  }, [props.query]);
  return (
    <section>
      <div className="toolbar">
        <input
          className="search"
          value={props.query}
          onChange={(e) => props.setQuery(e.target.value)}
          placeholder="بحث بالرمز أو الاسم"
        />
        <div className="segment">
          {(
            [
              ["all", "الكل"],
              ["halal", "حلال"],
              ["doubtful", "مشتبه"],
              ["haram", "حرام"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className={props.statusFilter === id ? "on" : ""}
              onClick={() => {
                track("screener_filter", { status: id });
                props.setStatusFilter(id);
              }}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        <button className="quiet" type="button" onClick={() => props.setAdvancedOpen(!props.advancedOpen)}>
          فلاتر متقدمة
          {props.advancedCount > 0 && <span className="count">{props.advancedCount}</span>}
        </button>
      </div>

      <div className={`advanced ${props.advancedOpen ? "open" : ""}`}>
        <label>
          القطاع
          <select
            value={props.sector}
            onChange={(e) => {
              track("screener_filter", { sector: e.target.value });
              props.setSector(e.target.value);
            }}
          >
            <option value="all">كل القطاعات</option>
            {props.sectors.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <div className="method-block">
          <span className="field-label">المنهجية</span>
          <div className="segment">
            <button
              className={props.methodology === "aaoifi" ? "on" : ""}
              onClick={() => {
                track("screener_filter", { methodology: "aaoifi" });
                props.setMethodology("aaoifi");
              }}
              type="button"
            >
              AAOIFI 30٪
            </button>
            <button
              className={props.methodology === "egx33" ? "on" : ""}
              onClick={() => {
                track("screener_filter", { methodology: "egx33" });
                props.setMethodology("egx33");
              }}
              type="button"
            >
              EGX33 33٪
            </button>
          </div>
        </div>
        <div className="advanced-checks">
          <label className="check">
            <input
              type="checkbox"
              checked={props.egx33Only}
              onChange={(e) => {
                track("screener_filter", { egx33: e.target.checked });
                props.setEgx33Only(e.target.checked);
              }}
            />
            مؤشر EGX33 فقط
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={props.usdOnly}
              onChange={(e) => {
                track("screener_filter", { usd: e.target.checked });
                props.setUsdOnly(e.target.checked);
              }}
            />
            شركات مرتبطة بالدولار
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={props.retireOnly}
              onChange={(e) => {
                track("screener_filter", { retire: e.target.checked });
                props.setRetireOnly(e.target.checked);
              }}
            />
            مختارات التقاعد
          </label>
        </div>
        <p className="hint" style={{ gridColumn: "1 / -1", margin: 0 }}>
          {methodologyCaption(props.methodology)}
          {props.methodology === "egx33"
            ? ` ${props.comparisonCount} من مكونات EGX33 تتجاوز حد AAOIFI 30٪ وتبقى دون اختبار 33٪، منها ORWE وTMGH وPHDC.`
            : ""}
        </p>
      </div>

      <div className="table-shell">
        <table>
          <thead>
            <tr>
              <SortHead label="السهم" column="name" sortKey={props.sortKey} sortDir={props.sortDir} onSort={props.onSort} />
              <SortHead label="الحكم" column="status" sortKey={props.sortKey} sortDir={props.sortDir} onSort={props.onSort} />
              <SortHead label="السعر (ج)" column="price" sortKey={props.sortKey} sortDir={props.sortDir} onSort={props.onSort} numeric />
              <SortHead label="التوزيعات %" column="yield" sortKey={props.sortKey} sortDir={props.sortDir} onSort={props.onSort} numeric />
              <SortHead label="P/E" column="pe" sortKey={props.sortKey} sortDir={props.sortDir} onSort={props.onSort} numeric />
              <SortHead label="الديون / القيمة السوقية %" column="debt" sortKey={props.sortKey} sortDir={props.sortDir} onSort={props.onSort} numeric />
              <th />
            </tr>
          </thead>
          <tbody>
            {props.stocks.map((stock) => (
              <tr key={stock.ticker} className="clickable" onClick={() => props.onOpen(stock)}>
                <td>
                  <div className="ticker">{stock.ticker}</div>
                  <div className="name">{stock.name_ar}</div>
                </td>
                <td>
                  <StatusMark status={stock.shariah_status} />
                </td>
                <td className="num">{stock.financials.price_egp == null ? NA : formatNumber(stock.financials.price_egp)}</td>
                <td className="num">{formatPct(stock.financials.dividend_yield_pct)}</td>
                <td className="num">{stock.financials.pe_ratio == null ? NA : formatNumber(stock.financials.pe_ratio)}</td>
                <td className="num">{formatPct(stock.aaoifi_ratios.interest_debt_to_market_cap_pct)}</td>
                <td>
                  <button
                    className="row-add"
                    type="button"
                    aria-label={`إضافة ${stock.ticker} للمحفظة`}
                    onClick={(event) => {
                      event.stopPropagation();
                      props.onQuickAdd(stock);
                    }}
                  >
                    +
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint" style={{ marginTop: 8 }}>{props.stocks.length} سهمًا</p>
    </section>
  );
}

function StockDrawer({
  stock,
  methodology,
  startAdding,
  watched,
  note,
  onClose,
  onWatch,
  onHold,
  onPurify,
  onChart,
  onNote,
}: {
  stock: Stock;
  methodology: Methodology;
  startAdding: boolean;
  watched: boolean;
  note: string;
  onClose: () => void;
  onWatch: () => Promise<void>;
  onHold: (shares: number, avg: number, intent: HoldingIntent) => Promise<void>;
  onPurify: () => void;
  onChart: () => void;
  onNote: (body: string) => Promise<void>;
}) {
  const egx = computeEgx33(stock);
  const [shares, setShares] = useState("100");
  const [avg, setAvg] = useState(stock.financials.price_egp == null ? "" : String(stock.financials.price_egp));
  const [intent, setIntent] = useState<HoldingIntent>("long_term");
  const [noteText, setNoteText] = useState(note);
  const [adding, setAdding] = useState(startAdding);
  const f = stock.financials;
  const r = stock.aaoifi_ratios;

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={stock.name_ar}>
        <div className="drawer-head">
          <div>
            <h2>{stock.name_ar}</h2>
            <div className="name">{stock.ticker} · {stock.sector_ar}</div>
            <div style={{ marginTop: 8 }}>
              <StatusMark status={stock.shariah_status} />
            </div>
            <p className="hint" style={{ margin: "8px 0 0" }}>
              {stock.in_egx33_shariah ? "عضو EGX33" : "خارج EGX33"}
              {stock.usd_revenue_exporter ? " · مرتبط بالدولار" : ""}
              {stock.retirement_dividend_pick ? " · مختار توزيعات" : ""}
            </p>
          </div>
          <button className="quiet" onClick={onClose} type="button">
            إغلاق
          </button>
        </div>
        <p className="small">{stock.shariah_reason_ar}</p>
        <RatioBar label="الديون / القيمة السوقية" value={r.interest_debt_to_market_cap_pct} limit={30} />
        <RatioBar label="الديون / الأصول" value={r.interest_debt_to_assets_pct} limit={33} />
        <RatioBar label="النقد / القيمة السوقية" value={r.cash_and_interest_bearing_to_market_cap_pct} limit={30} />
        <RatioBar label="الدخل غير المتوافق" value={r.non_compliant_income_pct} limit={5} />
        <p className="hint">نسبة التطهير: {formatPct(r.purification_ratio_pct)} · فترة البيانات: {r.data_period}</p>
        {methodology === "egx33" && (
          <p className="hint">
            اختبار EGX33: المقام {egx.denominator_label_ar ?? NA}. الديون/الأكبر {formatPct(egx.debt_to_max_pct)}، النقد/الأكبر {formatPct(egx.cash_to_max_pct)}.
            {egx.passes_ratio_tests == null
              ? " بعض النسب غير متاحة."
              : egx.passes_ratio_tests
                ? " النسب ضمن حدود 33٪ و5٪."
                : " إحدى النسب تتجاوز حدود المؤشر."}
          </p>
        )}
        <div className="metrics">
          <Metric label="السعر" value={formatEgp(f.price_egp)} />
          <Metric label="التغير" value={formatPct(f.change_pct)} />
          <Metric label="القيمة السوقية" value={formatCompactEgp(f.market_cap_egp)} />
          <Metric label="P/E" value={f.pe_ratio == null ? NA : formatNumber(f.pe_ratio)} />
          <Metric label="P/B" value={f.pb_ratio == null ? NA : formatNumber(f.pb_ratio)} />
          <Metric label="التوزيعات" value={formatPct(f.dividend_yield_pct)} />
          <Metric label="ربحية السهم" value={formatEgp(f.eps_egp)} />
          <Metric label="ROE" value={formatPct(f.roe_pct)} />
          <Metric label="الإيرادات" value={formatCompactEgp(f.revenue_egp)} />
          <Metric label="صافي الربح" value={formatCompactEgp(f.net_income_egp)} />
          <Metric label="الديون" value={formatCompactEgp(f.total_debt_egp)} />
          <Metric label="الأصول" value={formatCompactEgp(f.total_assets_egp)} />
          <Metric label="أعلى 52 أسبوعًا" value={formatEgp(f.week_52_high)} />
          <Metric label="أدنى 52 أسبوعًا" value={formatEgp(f.week_52_low)} />
        </div>
        <WeekRange low={f.week_52_low} high={f.week_52_high} price={f.price_egp} />
        <div className="actions">
          <button className="primary" type="button" onClick={() => setAdding(true)}>
            إضافة للمحفظة
          </button>
          <button className="ghost" type="button" onClick={onPurify}>
            حساب التطهير
          </button>
          <button className="ghost" type="button" onClick={() => void onWatch()}>
            {watched ? "في المتابعة" : "متابعة"}
          </button>
          <button className="ghost" type="button" onClick={onChart}>
            فتح الرسم
          </button>
        </div>
        {adding && (
          <div className="stack" style={{ marginTop: 12 }}>
            <label>
              نوع الحيازة
              <select value={intent} onChange={(e) => setIntent(e.target.value as HoldingIntent)}>
                <option value="long_term">طويل الأجل</option>
                <option value="trading">متاجرة</option>
              </select>
            </label>
            <div className="form-grid">
              <label>
                عدد الأسهم
                <input value={shares} onChange={(e) => setShares(e.target.value)} />
              </label>
              <label>
                متوسط الشراء
                <input value={avg} onChange={(e) => setAvg(e.target.value)} />
              </label>
            </div>
            <button
              className="primary"
              type="button"
              onClick={() => {
                const s = parsePositive(shares);
                const a = parsePositive(avg);
                if (s && a != null) void onHold(s, a, intent);
              }}
            >
              حفظ في المحفظة
            </button>
          </div>
        )}
        <label style={{ marginTop: 14 }}>
          ملاحظة
          <textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} />
        </label>
        <button className="ghost" type="button" onClick={() => void onNote(noteText)}>
          حفظ الملاحظة
        </button>
        <details className="group" style={{ marginTop: 14 }}>
          <summary>التقييم وملاحظات البيانات</summary>
          <p className="hint">{stock.valuation_summary_ar}</p>
          {stock.data_notes.map((item) => (
            <p key={item} className="hint">{item}</p>
          ))}
        </details>
      </aside>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function WeekRange({ low, high, price }: { low: number | null; high: number | null; price: number | null }) {
  if (low == null || high == null || price == null || !(high > low)) {
    return <p className="hint">موقع السعر داخل نطاق 52 أسبوعًا غير متاح.</p>;
  }
  const pct = Math.min(100, Math.max(0, ((price - low) / (high - low)) * 100));
  return (
    <div className="week-range">
      <div className="week-labels">
        <span>أدنى {formatEgp(low)}</span>
        <span>أعلى {formatEgp(high)}</span>
      </div>
      <div className="week-track" aria-label="موقع السعر بين أدنى وأعلى 52 أسبوعًا">
        <i style={{ insetInlineStart: `${pct}%` }} />
      </div>
      <p className="hint">السعر الحالي عند {formatPct(pct, 0)} من النطاق.</p>
    </div>
  );
}

function SectorMap({ stocks, onPick }: { stocks: Stock[]; onPick: (sector: string) => void }) {
  const rows = useMemo(() => {
    const groups = new Map<string, Stock[]>();
    for (const stock of stocks) {
      const list = groups.get(stock.sector_ar) ?? [];
      list.push(stock);
      groups.set(stock.sector_ar, list);
    }
    return [...groups.entries()]
      .map(([sector, items]) => {
        const yields = items.map((item) => item.financials.dividend_yield_pct).filter((value): value is number => value != null);
        const pes = items.map((item) => item.financials.pe_ratio).filter((value): value is number => value != null);
        return {
          sector,
          halal: items.filter((item) => item.shariah_status === "halal").length,
          doubtful: items.filter((item) => item.shariah_status === "doubtful").length,
          haram: items.filter((item) => item.shariah_status === "haram").length,
          avgYield: yields.length ? yields.reduce((sum, value) => sum + value, 0) / yields.length : null,
          avgPe: pes.length ? pes.reduce((sum, value) => sum + value, 0) / pes.length : null,
        };
      })
      .sort((a, b) => a.sector.localeCompare(b.sector, "ar"));
  }, [stocks]);

  return (
    <section>
      <div className="page-head">
        <h1>خريطة القطاعات</h1>
      </div>
      <p className="hint">المتوسطات تتجاهل القيم غير المتاحة. اضغط قطاعًا لتصفية الجدول.</p>
      <div className="table-shell" style={{ maxHeight: "none" }}>
        <table>
          <thead>
            <tr>
              <th>القطاع</th>
              <th className="num">حلال</th>
              <th className="num">مشتبه</th>
              <th className="num">حرام</th>
              <th className="num">متوسط العائد</th>
              <th className="num">متوسط P/E</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.sector} onClick={() => onPick(row.sector)}>
                <td>{row.sector}</td>
                <td className="num">{formatNumber(row.halal, 0)}</td>
                <td className="num">{formatNumber(row.doubtful, 0)}</td>
                <td className="num">{formatNumber(row.haram, 0)}</td>
                <td className="num">{row.avgYield == null ? NA : formatPct(row.avgYield)}</td>
                <td className="num">{row.avgPe == null ? NA : formatNumber(row.avgPe)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}


function HistoryView({
  history,
}: {
  history: { metadata: HistoryFile["metadata"]; monthly_points: HistoryPoint[] };
}) {
  const [currency, setCurrency] = useState<ChartCurrency>("egp");
  const [afterZakat, setAfterZakat] = useState(false);
  const [logScale, setLogScale] = useState(true);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const points = history.monthly_points;

  const chartData = useMemo(() => {
    const zakatSeries = Object.fromEntries(
      SERIES.map((series) => [series.id, applyAnnualZakat(points, series.id, currency)]),
    ) as Record<string, number[]>;
    return points.map((point, index) => {
      const row: Record<string, string | number> = { date: point.date };
      for (const series of SERIES) {
        row[series.id] = afterZakat ? zakatSeries[series.id][index] : seriesValue(point, series.id, currency);
      }
      return row;
    });
  }, [points, currency, afterZakat]);

  const years = history.metadata.summary.years;
  const startValue = currency === "egp" ? 10000 : 1000;

  return (
    <section>
      <div className="surface">
        <div className="chart-head">
          <h1 style={{ margin: 0, fontSize: 18 }}>الأداء التاريخي</h1>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <div className="segment">
              <button className={currency === "egp" ? "on" : ""} onClick={() => setCurrency("egp")} type="button">10,000 ج</button>
              <button className={currency === "usd" ? "on" : ""} onClick={() => setCurrency("usd")} type="button">$1,000</button>
            </div>
            <div className="segment">
              <button className={!afterZakat ? "on" : ""} onClick={() => setAfterZakat(false)} type="button">قبل الزكاة</button>
              <button className={afterZakat ? "on" : ""} onClick={() => setAfterZakat(true)} type="button">بعد الزكاة</button>
            </div>
            <button className="quiet" type="button" onClick={() => setLogScale(!logScale)}>
              {logScale ? "مقياس لوغاريتمي" : "مقياس خطي"}
            </button>
          </div>
        </div>
        <div className="chart-head">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {SERIES.map((series) => (
              <button
                key={series.id}
                className="quiet"
                type="button"
                onClick={() => setHidden((prev) => ({ ...prev, [series.id]: !prev[series.id] }))}
                style={{ opacity: hidden[series.id] ? 0.45 : 1 }}
              >
                {series.label}
              </button>
            ))}
          </div>
        </div>
        {afterZakat && (
          <p className="hint">بعد الزكاة محسوب بخصم 2.5٪ عند كل انتقال سنة، ثم استمرار المسار الموثق.</p>
        )}
        <HistoryChart data={chartData} hidden={hidden} logScale={logScale} currency={currency} />
      </div>
      <p className="hint" style={{ marginTop: 12 }}>
        {history.metadata.range.monthly_points} نقطة شهرية من {history.metadata.range.start} إلى {history.metadata.range.end}.
        الذهب وS&P 500 للمقارنة السعرية. المصدر: {history.metadata.source}
      </p>
      <div className="table-shell" style={{ maxHeight: "none" }}>
        <table>
          <thead>
            <tr>
              <th>الأصل</th>
              <th className="num">قبل الزكاة</th>
              <th className="num">المعروض</th>
              <th className="num">العائد الكلي</th>
              <th className="num">النمو السنوي</th>
            </tr>
          </thead>
          <tbody>
            {SERIES.map((series) => {
              const last = chartData[chartData.length - 1]?.[series.id];
              const before = seriesValue(points[points.length - 1], series.id, currency);
              const shown = typeof last === "number" ? last : null;
              const total = shown == null ? null : (shown / startValue - 1) * 100;
              const growth = shown == null ? null : cagr(startValue, shown, years);
              return (
                <tr key={series.id}>
                  <td>{series.label}</td>
                  <td className="num">{currency === "egp" ? formatEgp(before) : `${formatNumber(before)} دولار`}</td>
                  <td className="num">{shown == null ? NA : currency === "egp" ? formatEgp(shown) : `${formatNumber(shown)} دولار`}</td>
                  <td className="num">{formatPct(total)}</td>
                  <td className="num">{formatPct(growth)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PortfolioView({
  stocks,
  initialMode,
  portfolio,
  viewerName,
  error,
  onWatch,
  onHold,
  onRemoveHold,
  onNote,
}: {
  stocks: Stock[];
  initialMode: "real" | "paper";
  portfolio: PortfolioPayload;
  viewerName: string;
  error: string;
  onWatch: (ticker: string, on: boolean) => Promise<void>;
  onHold: (payload: {
    ticker: string;
    shares: number;
    avg_buy_price: number;
    intent: HoldingIntent;
    zakatable_assets_egp: number | null;
  }) => Promise<void>;
  onRemoveHold: (ticker: string) => Promise<void>;
  onNote: (ticker: string, body: string) => Promise<void>;
}) {
  const byTicker = stockMap(stocks);
  const [open, setOpen] = useState(false);
  const [ticker, setTicker] = useState(stocks[0]?.ticker ?? "");
  const [shares, setShares] = useState("100");
  const [avg, setAvg] = useState("");
  const [intent, setIntent] = useState<HoldingIntent>("long_term");
  const [zakatable, setZakatable] = useState("");
  const [watchTicker, setWatchTicker] = useState(stocks[0]?.ticker ?? "");
  const [noteTicker, setNoteTicker] = useState(stocks[0]?.ticker ?? "");
  const [noteBody, setNoteBody] = useState("");
  const [more, setMore] = useState(false);
  const [mode, setMode] = useState<"real" | "paper">(initialMode);
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const rows = portfolio.holdings.map((holding) => {
    const stock = byTicker.get(holding.ticker);
    const price = stock?.financials.price_egp ?? null;
    const value = price == null ? null : holding.shares * price;
    const cost = holding.shares * holding.avg_buy_price;
    const yieldPct = stock?.financials.dividend_yield_pct ?? null;
    const dividend = value != null && yieldPct != null ? value * (yieldPct / 100) : null;
    const ratio = stock?.aaoifi_ratios.purification_ratio_pct ?? null;
    const purify = dividend != null && ratio != null ? dividend * (ratio / 100) : null;
    return { holding, stock, value, cost, dividend, purify };
  });

  const totalValue = rows.reduce((sum, row) => sum + (row.value ?? 0), 0);
  const totalDiv = rows.reduce((sum, row) => sum + (row.dividend ?? 0), 0);
  const totalPurifyKnown = rows.every(
    (row) => row.purify != null || row.dividend === 0 || row.stock?.aaoifi_ratios.purification_ratio_pct === 0,
  );
  const totalPurify = rows.reduce((sum, row) => sum + (row.purify ?? 0), 0);
  const health = { halal: 0, doubtful: 0, haram: 0 };
  for (const row of rows) {
    if (row.value == null || !row.stock) continue;
    health[row.stock.shariah_status] += row.value;
  }
  const pct = (part: number) => (totalValue > 0 ? (part / totalValue) * 100 : 0);

  return (
    <section>
      <div className="page-head">
        <h1>محفظتي والتداول التدريبي</h1>
        {mode === "real" && (
          <button className="primary" type="button" onClick={() => setOpen(true)}>
            + إضافة سهم
          </button>
        )}
      </div>
      <div className="segment" style={{ marginBottom: 12 }}>
        <button className={mode === "real" ? "on" : ""} type="button" onClick={() => setMode("real")}>
          محفظتي الحقيقية
        </button>
        <button className={mode === "paper" ? "on" : ""} type="button" onClick={() => setMode("paper")}>
          التداول التدريبي (100,000 ج.م افتراضي)
        </button>
      </div>
      {mode === "paper" && <PaperTrade stocks={stocks} />}
      {mode === "real" && (
      <>
      {viewerName && <p className="hint">الحفظ مرتبط بـ {viewerName}</p>}
      {error && <p className="error">{error}</p>}
      <div className="summary-strip">
        <span>القيمة<strong>{formatEgp(totalValue)}</strong></span>
        <span>التوزيعات<strong>{formatEgp(totalDiv)}</strong></span>
        <span>التطهير<strong>{formatEgp(totalPurify)}</strong></span>
        <span>حلال<strong>{formatPct(pct(health.halal), 1)}</strong></span>
        <span>مشتبه<strong>{formatPct(pct(health.doubtful), 1)}</strong></span>
        <span>حرام<strong>{formatPct(pct(health.haram), 1)}</strong></span>
      </div>
      {!totalPurifyKnown && rows.length > 0 && (
        <p className="hint">بعض نسب التطهير غير متاحة، لذلك مجموع التطهير يشمل القيم المعروفة فقط.</p>
      )}
      <div className="table-shell" style={{ maxHeight: "none" }}>
        <table>
          <thead>
            <tr>
              <th>السهم</th>
              <th>الحكم</th>
              <th className="num">الكمية</th>
              <th className="num">الشراء</th>
              <th className="num">القيمة</th>
              <th className="num">الربح/الخسارة</th>
              <th className="num">التوزيع</th>
              <th className="num">التطهير</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={9}>لا توجد حيازات بعد.</td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.holding.ticker}>
                <td>
                  <div className="ticker">{row.holding.ticker}</div>
                  <div className="name">{row.stock?.name_ar ?? NA}</div>
                </td>
                <td>{row.stock ? <StatusMark status={row.stock.shariah_status} /> : NA}</td>
                <td className="num">{formatNumber(row.holding.shares)}</td>
                <td className="num">{formatEgp(row.holding.avg_buy_price)}</td>
                <td className="num">{formatEgp(row.value)}</td>
                <td className="num">{row.value == null ? NA : formatEgp(row.value - row.cost)}</td>
                <td className="num">{formatEgp(row.dividend)}</td>
                <td className="num">{formatEgp(row.purify)}</td>
                <td>
                  <button className="danger" type="button" onClick={() => void onRemoveHold(row.holding.ticker)}>
                    حذف
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="actions">
        <button className="quiet" type="button" onClick={() => setMore(!more)}>
          المتابعة والملاحظات
        </button>
      </div>
      {more && (
        <div className="surface stack" style={{ marginTop: 10 }}>
          <div className="form-grid">
            <label>
              سهم للمتابعة
              <select value={watchTicker} onChange={(e) => setWatchTicker(e.target.value)}>
                {stocks.map((stock) => (
                  <option key={stock.ticker} value={stock.ticker}>
                    {stock.ticker} — {stock.name_ar}
                  </option>
                ))}
              </select>
            </label>
            <div className="actions">
              <button className="ghost" type="button" onClick={() => void onWatch(watchTicker, true)}>
                إضافة للمتابعة
              </button>
            </div>
          </div>
          <div className="actions">
            {portfolio.watchlist.map((item) => (
              <button key={item} className="quiet" type="button" onClick={() => void onWatch(item, false)}>
                {item} ×
              </button>
            ))}
          </div>
          <label>
            ملاحظة على سهم
            <select
              value={noteTicker}
              onChange={(e) => {
                setNoteTicker(e.target.value);
                setNoteBody(portfolio.notes.find((item) => item.ticker === e.target.value)?.body ?? "");
              }}
            >
              {stocks.map((stock) => (
                <option key={stock.ticker} value={stock.ticker}>
                  {stock.ticker}
                </option>
              ))}
            </select>
          </label>
          <textarea value={noteBody} onChange={(e) => setNoteBody(e.target.value)} />
          <button className="ghost" type="button" onClick={() => void onNote(noteTicker, noteBody)}>
            حفظ الملاحظة
          </button>
        </div>
      )}

      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <div className="page-head">
              <h1>إضافة سهم</h1>
              <button className="quiet" type="button" onClick={() => setOpen(false)}>إغلاق</button>
            </div>
            <label>
              السهم
              <select value={ticker} onChange={(e) => setTicker(e.target.value)}>
                {stocks.map((stock) => (
                  <option key={stock.ticker} value={stock.ticker}>
                    {stock.ticker} — {stock.name_ar}
                  </option>
                ))}
              </select>
            </label>
            <label>
              النوع
              <select value={intent} onChange={(e) => setIntent(e.target.value as HoldingIntent)}>
                <option value="long_term">طويل الأجل</option>
                <option value="trading">متاجرة</option>
              </select>
            </label>
            <div className="form-grid">
              <label>
                عدد الأسهم
                <input value={shares} onChange={(e) => setShares(e.target.value)} />
              </label>
              <label>
                متوسط الشراء
                <input value={avg} onChange={(e) => setAvg(e.target.value)} />
              </label>
            </div>
            <label>
              الأصول الزكوية (اختياري)
              <input value={zakatable} onChange={(e) => setZakatable(e.target.value)} />
            </label>
            <button
              className="primary"
              type="button"
              onClick={() => {
                const s = parsePositive(shares);
                const a = parsePositive(avg);
                if (!s || a == null) return;
                void onHold({
                  ticker,
                  shares: s,
                  avg_buy_price: a,
                  intent,
                  zakatable_assets_egp: zakatable.trim() === "" ? null : parsePositive(zakatable),
                }).then(() => setOpen(false));
              }}
            >
              حفظ
            </button>
          </div>
        </div>
      )}
      </>
      )}
    </section>
  );
}
