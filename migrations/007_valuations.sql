create table if not exists account_valuations (
  id bigserial primary key,
  owner text not null,
  account text not null check (account in ('paper','real')),
  sampled_at timestamptz not null default now(),
  total_egp double precision not null,
  fresh boolean not null default false
);
create index if not exists valuation_history on account_valuations(owner,account,sampled_at desc);
