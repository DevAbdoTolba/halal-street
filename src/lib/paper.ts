import { eligible } from "./criteria";
import { sql } from "./db";
import { getStock } from "./ready";

const STARTING_CASH = 100_000;
const MAX_SHARES = 1_000_000_000;

export type PaperPosition = {
  ticker: string;
  shares: number;
  avg_buy_price: number;
};

export type PaperTrade = {
  id: string;
  ticker: string;
  side: "buy" | "sell";
  shares: number;
  price_egp: number;
  created_at: string;
};

export type PaperPayload = {
  cash_egp: number;
  positions: PaperPosition[];
  trades: PaperTrade[];
};

async function ensureAccount(owner: string): Promise<void> {
  await sql(
    `insert into paper_accounts (owner, cash_egp) values ($1, $2)
     on conflict (owner) do nothing`,
    [owner, STARTING_CASH],
  );
}

export async function loadPaper(owner: string): Promise<PaperPayload> {
  await ensureAccount(owner);
  const account = await sql<{ cash_egp: number }>("select cash_egp from paper_accounts where owner = $1", [owner]);
  const positions = await sql<PaperPosition>(
    "select ticker, shares, avg_buy_price from paper_positions where owner = $1 order by ticker asc",
    [owner],
  );
  const trades = await sql<PaperTrade>(
    `select id::text as id, ticker, side, shares, price_egp, created_at::text as created_at
     from paper_trades where owner = $1 order by id desc limit 100`,
    [owner],
  );
  return {
    cash_egp: Number(account[0]?.cash_egp ?? STARTING_CASH),
    positions: positions.map((row) => ({
      ticker: row.ticker,
      shares: Number(row.shares),
      avg_buy_price: Number(row.avg_buy_price),
    })),
    trades: trades.map((row) => ({
      id: row.id,
      ticker: row.ticker,
      side: row.side === "sell" ? "sell" : "buy",
      shares: Number(row.shares),
      price_egp: Number(row.price_egp),
      created_at: row.created_at,
    })),
  };
}

export async function resetPaper(owner: string): Promise<PaperPayload> {
  await sql("delete from paper_trades where owner = $1", [owner]);
  await sql("delete from paper_positions where owner = $1", [owner]);
  await sql(
    `insert into paper_accounts (owner, cash_egp, updated_at) values ($1, $2, now())
     on conflict (owner) do update set cash_egp = excluded.cash_egp, updated_at = now()`,
    [owner, STARTING_CASH],
  );
  return loadPaper(owner);
}

export async function tradePaper(
  owner: string,
  ticker: string,
  side: "buy" | "sell",
  shares: number,
  expectedPrice?:number,
): Promise<string | null> {
  if (!(shares > 0) || shares > MAX_SHARES) return "عدد الأسهم غير صالح";
  const stock = await getStock(ticker);
  if (!stock) return "السهم غير موجود في البيانات الموثقة";
  if (side === "buy" && !eligible(stock)) return "السهم غير متاح للشراء التدريبي";
  const price = stock.financials.price_egp;
  if (expectedPrice !== undefined && price !== expectedPrice) return "السعر اتغيّر. حدّث الصفحة وراجع الحسبة الأول.";
  if (price == null || !(price > 0)) return "سعر السهم غير متاح";

  await ensureAccount(owner);
  const account = await sql<{ cash_egp: number }>("select cash_egp from paper_accounts where owner = $1", [owner]);
  const cash = Number(account[0]?.cash_egp ?? STARTING_CASH);
  const held = await sql<PaperPosition>(
    "select ticker, shares, avg_buy_price from paper_positions where owner = $1 and ticker = $2",
    [owner, ticker],
  );
  const currentShares = Number(held[0]?.shares ?? 0);
  const currentAvg = Number(held[0]?.avg_buy_price ?? 0);
  const value = shares * price;

  if (side === "buy") {
    if (cash + 1e-8 < value) return "الرصيد الافتراضي لا يكفي";
    const nextShares = currentShares + shares;
    const nextAvg = nextShares > 0 ? (currentShares * currentAvg + value) / nextShares : price;
    await sql("update paper_accounts set cash_egp = $2, updated_at = now() where owner = $1", [owner, cash - value]);
    await sql(
      `insert into paper_positions (owner, ticker, shares, avg_buy_price) values ($1, $2, $3, $4)
       on conflict (owner, ticker) do update set shares = excluded.shares, avg_buy_price = excluded.avg_buy_price`,
      [owner, ticker, nextShares, nextAvg],
    );
  } else {
    if (currentShares + 1e-8 < shares) return "الكمية أكبر من الحيازة التدريبية";
    const nextShares = currentShares - shares;
    await sql("update paper_accounts set cash_egp = $2, updated_at = now() where owner = $1", [owner, cash + value]);
    if (nextShares <= 1e-8) {
      await sql("delete from paper_positions where owner = $1 and ticker = $2", [owner, ticker]);
    } else {
      await sql("update paper_positions set shares = $3 where owner = $1 and ticker = $2", [owner, ticker, nextShares]);
    }
  }

  await sql(
    "insert into paper_trades (owner, ticker, side, shares, price_egp) values ($1, $2, $3, $4, $5)",
    [owner, ticker, side, shares, price],
  );
  return null;
}
