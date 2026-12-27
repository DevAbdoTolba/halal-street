alter table stocks add column if not exists baseline_payload jsonb;

update stocks
set baseline_payload = payload
where baseline_payload is null;

create table if not exists refresh_state (
  id text primary key,
  last_refreshed_at timestamptz,
  last_trigger text,
  payload jsonb not null default '{}'::jsonb
);
