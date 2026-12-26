create table if not exists dataset_meta (
  id text primary key,
  payload jsonb not null
);

create table if not exists stocks (
  ticker text primary key,
  payload jsonb not null
);

create table if not exists history_points (
  date text primary key,
  payload jsonb not null
);

create table if not exists watchlist (
  owner text not null,
  ticker text not null,
  created_at timestamptz not null default now(),
  primary key (owner, ticker)
);

create table if not exists holdings (
  owner text not null,
  ticker text not null,
  shares double precision not null,
  avg_buy_price double precision not null,
  intent text not null default 'long_term',
  zakatable_assets_egp double precision,
  updated_at timestamptz not null default now(),
  primary key (owner, ticker)
);

create table if not exists notes (
  owner text not null,
  ticker text not null,
  body text not null,
  updated_at timestamptz not null default now(),
  primary key (owner, ticker)
);

create table if not exists user_settings (
  owner text primary key,
  gold_21k_egp double precision,
  gold_24k_egp double precision,
  usd_egp double precision,
  updated_at timestamptz not null default now()
);

create index if not exists watchlist_owner_idx on watchlist (owner);
create index if not exists holdings_owner_idx on holdings (owner);
create index if not exists notes_owner_idx on notes (owner);
