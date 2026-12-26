create table if not exists reading_progress (
  owner text not null,
  item_id text not null,
  scroll_pct double precision not null default 0,
  completed boolean not null default false,
  last_read_at timestamptz not null default now(),
  primary key (owner, item_id)
);

create table if not exists library_notes (
  id bigserial primary key,
  owner text not null,
  item_id text,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists paper_accounts (
  owner text primary key,
  cash_egp double precision not null default 100000,
  updated_at timestamptz not null default now()
);

create table if not exists paper_positions (
  owner text not null,
  ticker text not null,
  shares double precision not null,
  avg_buy_price double precision not null,
  primary key (owner, ticker)
);

create table if not exists paper_trades (
  id bigserial primary key,
  owner text not null,
  ticker text not null,
  side text not null,
  shares double precision not null,
  price_egp double precision not null,
  created_at timestamptz not null default now()
);

create index if not exists reading_progress_owner_idx on reading_progress (owner);
create index if not exists library_notes_owner_idx on library_notes (owner);
create index if not exists paper_positions_owner_idx on paper_positions (owner);
create index if not exists paper_trades_owner_idx on paper_trades (owner);
