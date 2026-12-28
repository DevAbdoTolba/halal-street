import { sql } from "./db";
type Account = "paper" | "real";

// A missing price invalidates the entire observation. Never draw it as zero.
export async function snapshot(
  owner: string | null,
  account: Account | null,
  event: "initial" | "refresh" | "change" | "reset",
  fresh: string[] = [],
) {
  try {
    if (event === "reset")
      await sql("delete from account_valuations where owner=$1 and account='paper'", [owner]);
    await sql(
      `with positions as (
      select owner,'paper' as account,ticker,shares from paper_positions
      union all select owner,'real',ticker,shares from holdings
    ), accounts as (
      select owner,'paper' as account,cash_egp from paper_accounts
      union all select distinct owner,'real',0 from holdings
      union select $1::text,'real',0 where $1::text is not null and $2::text='real' and $3='change'
    ), prices as (
      select ticker,(payload->'financials'->>'price_egp')::float8 as price from stocks
    )
    insert into account_valuations(owner,account,total_egp,fresh)
    select a.owner,a.account,a.cash_egp+coalesce(sum(p.shares*s.price),0),
      $3='refresh' and bool_and(p.ticker is null or p.ticker=any($4::text[]))
    from accounts a left join positions p using(owner,account) left join prices s using(ticker)
    where ($1::text is null or a.owner=$1) and ($2::text is null or a.account=$2)
      and ($3<>'initial' or not exists(select from account_valuations v where v.owner=a.owner and v.account=a.account))
    group by a.owner,a.account,a.cash_egp
    having count(p.ticker)=count(*) filter(where s.price>0)`,
      [owner, account, event, fresh],
    );
  } catch {
    // A history failure must never prompt resubmission of a completed order.
    console.error("Could not record account valuation", event);
  }
}

export async function historyFor(owner: string, account: Account) {
  const points = await sql<{ at: string; total: number; fresh: boolean; age: number }>(
    `
    select sampled_at as at,total_egp as total,fresh,
      (now() at time zone 'Africa/Cairo')::date-(sampled_at at time zone 'Africa/Cairo')::date as age
    from account_valuations where owner=$1 and account=$2 and sampled_at >= now()-interval '6 months'
    order by sampled_at,id`,
    [owner, account],
  );
  const previous = points.filter((p) => p.age === 1).at(-1);
  const closes = await sql<{ symbol: string; values: number[]; end: string }>(`
    select symbol,array_agg(close order by bar_time) as values,max(bar_time) as end
    from (select symbol,bar_time,close,row_number() over(partition by symbol order by bar_time desc) as n
          from ohlc_bars where timeframe='D' and close>0) d
    where n<=12 group by symbol having count(*)>=2`);
  return {
    points,
    closes,
    previous:
      account === "paper" && previous?.fresh && points.at(-1)?.fresh && points.at(-1)?.age === 0
        ? previous.total
        : null,
  };
}
