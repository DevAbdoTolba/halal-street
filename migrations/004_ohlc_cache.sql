create table if not exists ohlc_bars (
  symbol text not null,
  timeframe text not null,
  bar_time text not null,
  open double precision not null,
  high double precision not null,
  low double precision not null,
  close double precision not null,
  volume double precision,
  source text not null,
  fetched_at timestamptz not null default now(),
  primary key (symbol, timeframe, bar_time)
);

create table if not exists market_quotes (
  symbol text primary key,
  payload jsonb not null,
  fetched_at timestamptz not null default now()
);
