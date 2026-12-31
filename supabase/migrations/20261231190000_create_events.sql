-- Product events from the quiz. The browser may only insert. Reading is limited to the analyst role.

create table public.events (
  event_id uuid primary key,
  event_name text not null check (
    event_name in (
      'quiz_started', 'question_viewed', 'hint_used',
      'question_answered', 'quiz_completed', 'quiz_shared'
    )
  ),
  schema_version smallint not null check (schema_version >= 1),
  -- From the visitor's clock, which can be wrong. Compare with received_at.
  occurred_at timestamptz not null,
  -- Set by the server: the public role has no permission to write this column.
  received_at timestamptz not null default now(),
  visitor_id uuid not null,
  session_id uuid not null,
  attempt_id uuid,
  app_version text not null check (char_length(app_version) between 1 and 32),
  device_type text not null check (device_type in ('mobile', 'tablet', 'desktop')),
  referrer_domain text check (char_length(referrer_domain) between 1 and 253),
  utm_source text check (utm_source ~ '^[a-z0-9._-]{1,50}$'),
  is_test boolean not null,
  properties jsonb not null,
  constraint events_properties_is_object check (jsonb_typeof(properties) = 'object'),
  constraint events_properties_max_size check (octet_length(properties::text) <= 2048)
);

-- Used by the daily deletion job.
create index events_received_at_idx on public.events (received_at);

alter table public.events enable row level security;

-- Supabase can grant full access to new tables by default, so remove everything first.
revoke all on table public.events from public, anon, authenticated, service_role;

grant insert (
  event_id, event_name, schema_version, occurred_at, visitor_id, session_id, attempt_id,
  app_version, device_type, referrer_domain, utm_source, is_test, properties
) on table public.events to anon;

create policy "Public can insert events"
  on public.events for insert to anon
  with check (true);

-- Read-only role for analysis. It cannot log in until you set a password, which must stay out of this repo.
do $$
begin
  if not exists (select from pg_roles where rolname = 'analyst') then
    create role analyst with login;
  end if;
end
$$;
alter role analyst set default_transaction_read_only = on;

grant usage on schema public to analyst;
grant select on table public.events to analyst;

create policy "Analyst can read events"
  on public.events for select to analyst
  using (true);

-- The privacy page promises deletion after 1 year. Runs every day at 03:15 UTC.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'delete-events-after-1-year',
  '15 3 * * *',
  $$delete from public.events where received_at < now() - interval '1 year'$$
);
