create table if not exists analytics_salts (
  day date primary key,
  salt text not null,
  created_at timestamptz not null default now()
);

create table if not exists analytics_settings (
  id integer primary key,
  retention_days integer not null default 90,
  skip_owner boolean not null default true
);

insert into analytics_settings (id, retention_days, skip_owner)
values (1, 90, true)
on conflict (id) do nothing;

create table if not exists analytics_hits (
  id bigserial primary key,
  occurred_at timestamptz not null default now(),
  kind text not null,
  visitor_hash text not null,
  session_id text not null,
  path text not null,
  referrer text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  country text,
  device text,
  browser text,
  os text,
  screen text,
  language text,
  event_name text,
  event_props jsonb,
  vital_name text,
  vital_value double precision,
  duration_ms integer
);

create index if not exists analytics_hits_time_idx on analytics_hits (occurred_at desc);
create index if not exists analytics_hits_kind_idx on analytics_hits (kind, occurred_at desc);
create index if not exists analytics_hits_session_idx on analytics_hits (session_id, occurred_at);
create index if not exists analytics_hits_visitor_idx on analytics_hits (visitor_hash, occurred_at);
