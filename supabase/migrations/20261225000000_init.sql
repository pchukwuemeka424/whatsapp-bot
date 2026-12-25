-- WhatsApp Bot Manager schema for Supabase (Postgres).
-- The app server talks to the database with the service role key, which bypasses RLS.
-- Browsers only connect to Supabase Realtime, using a short-lived JWT minted by
-- /api/realtime/token; the RLS policies below decide which change events they receive.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.wa_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  email text not null unique,
  password_hash text not null,
  full_name text not null,
  role text not null default 'user' check (role in ('user', 'admin', 'super_admin')),
  is_active boolean not null default true,
  last_login timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index wa_users_role_idx on public.wa_users (role);
create index wa_users_created_at_idx on public.wa_users (created_at desc);

create table public.wa_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.wa_users (id) on delete cascade,
  name text not null,
  session_id text not null unique,
  phone_number text,
  push_name text,
  status text not null default 'initializing'
    check (status in ('initializing', 'pending', 'connected', 'disconnected', 'error')),
  -- Data URL of the current pairing QR code while status = 'pending'.
  qr text,
  last_seen timestamptz,
  -- Optional overrides for the notices sent to senders. Supports {word} and {time}.
  warn_template text,
  block_template text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index wa_devices_user_id_idx on public.wa_devices (user_id);
create index wa_devices_status_idx on public.wa_devices (status);
create index wa_devices_created_at_idx on public.wa_devices (created_at desc);

create table public.wa_blocklist_entries (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.wa_devices (id) on delete cascade,
  phone_number text not null,
  contact_name text,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (device_id, phone_number)
);

create table public.wa_blocked_words (
  id uuid primary key default gen_random_uuid(),
  -- null = global rule managed by admins and applied to every device
  device_id uuid references public.wa_devices (id) on delete cascade,
  word text not null,
  exact_match boolean not null default false,
  case_sensitive boolean not null default false,
  action text not null default 'block' check (action in ('block', 'warn', 'replace')),
  replacement_text text,
  created_by uuid references public.wa_users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index wa_blocked_words_device_word_idx on public.wa_blocked_words (device_id, word);
create index wa_blocked_words_created_at_idx on public.wa_blocked_words (created_at desc);

create table public.wa_warnings (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.wa_devices (id) on delete cascade,
  phone_number text not null,
  blocked_word_id uuid references public.wa_blocked_words (id) on delete set null,
  word text not null,
  action text not null check (action in ('block', 'warn', 'replace')),
  original_message text not null default '',
  processed_message text,
  notified boolean not null default false,
  created_at timestamptz not null default now()
);
create index wa_warnings_device_created_idx on public.wa_warnings (device_id, created_at desc);
create index wa_warnings_device_phone_idx on public.wa_warnings (device_id, phone_number);
create index wa_warnings_created_at_idx on public.wa_warnings (created_at desc);

create table public.wa_message_logs (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.wa_devices (id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  "from" text not null,
  "to" text not null,
  type text not null default 'text'
    check (type in ('text', 'image', 'video', 'audio', 'document', 'sticker', 'location', 'other')),
  content text not null default '',
  flag text check (flag in ('blocked', 'warned', 'filtered')),
  created_at timestamptz not null default now()
);
create index wa_message_logs_device_created_idx on public.wa_message_logs (device_id, created_at desc);
create index wa_message_logs_created_at_idx on public.wa_message_logs (created_at desc);

create table public.wa_settings (
  key text primary key,
  value jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wa_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.wa_users (id) on delete set null,
  actor_name text not null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index wa_audit_logs_created_at_idx on public.wa_audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------

create or replace function public.wa_set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger wa_users_updated_at before update on public.wa_users
  for each row execute function public.wa_set_updated_at();
create trigger wa_devices_updated_at before update on public.wa_devices
  for each row execute function public.wa_set_updated_at();
create trigger wa_blocklist_entries_updated_at before update on public.wa_blocklist_entries
  for each row execute function public.wa_set_updated_at();
create trigger wa_blocked_words_updated_at before update on public.wa_blocked_words
  for each row execute function public.wa_set_updated_at();
create trigger wa_settings_updated_at before update on public.wa_settings
  for each row execute function public.wa_set_updated_at();

-- ---------------------------------------------------------------------------
-- Views used by list endpoints (joins + search). security_invoker keeps RLS in force.
-- ---------------------------------------------------------------------------

create view public.wa_users_with_device_counts with (security_invoker = true) as
select
  u.id, u.username, u.email, u.full_name, u.role, u.is_active, u.last_login, u.created_at, u.updated_at,
  count(d.id)::int as device_count,
  (count(d.id) filter (where d.status = 'connected'))::int as connected_count
from public.wa_users u
left join public.wa_devices d on d.user_id = u.id
group by u.id;

create view public.wa_devices_with_owner with (security_invoker = true) as
select d.*, u.username as owner_username, u.full_name as owner_full_name, u.email as owner_email
from public.wa_devices d
join public.wa_users u on u.id = d.user_id;

create view public.wa_blocked_words_with_device with (security_invoker = true) as
select w.*, d.name as device_name, u.username as owner_username
from public.wa_blocked_words w
left join public.wa_devices d on d.id = w.device_id
left join public.wa_users u on u.id = d.user_id;

create view public.wa_message_logs_with_device with (security_invoker = true) as
select m.*, d.name as device_name
from public.wa_message_logs m
left join public.wa_devices d on d.id = m.device_id;

create view public.wa_warnings_with_device with (security_invoker = true) as
select w.*, d.name as device_name
from public.wa_warnings w
left join public.wa_devices d on d.id = w.device_id;

-- ---------------------------------------------------------------------------
-- Aggregations called through RPC by the server
-- ---------------------------------------------------------------------------

create or replace function public.wa_device_status_counts()
returns table (status text, count int)
language sql stable as $$
  select status, count(*)::int from public.wa_devices group by status;
$$;

create or replace function public.wa_blocked_word_stats()
returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'byAction', coalesce((
      select jsonb_object_agg(action, n) from (
        select action, count(*)::int as n from public.wa_blocked_words group by action
      ) a
    ), '{}'::jsonb),
    'topDevices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'deviceId', t.device_id, 'name', d.name, 'username', u.username, 'count', t.n
      ) order by t.n desc)
      from (
        select device_id, count(*)::int as n
        from public.wa_blocked_words
        where device_id is not null
        group by device_id
        order by n desc
        limit 10
      ) t
      join public.wa_devices d on d.id = t.device_id
      join public.wa_users u on u.id = d.user_id
    ), '[]'::jsonb)
  );
$$;

create or replace function public.wa_warning_stats(p_device uuid, p_since timestamptz)
returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'byAction', coalesce((
      select jsonb_object_agg(action, n) from (
        select action, count(*)::int as n
        from public.wa_warnings
        where device_id = p_device and created_at >= p_since
        group by action
      ) a
    ), '{}'::jsonb),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('date', day, 'count', n) order by day)
      from (
        select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day, count(*)::int as n
        from public.wa_warnings
        where device_id = p_device and created_at >= p_since
        group by day
      ) d
    ), '[]'::jsonb),
    'frequentViolators', coalesce((
      select jsonb_agg(jsonb_build_object(
        'phoneNumber', phone_number, 'count', n, 'lastViolation', last_violation, 'words', words
      ) order by n desc, last_violation desc)
      from (
        select phone_number, count(*)::int as n, max(created_at) as last_violation,
               array_agg(distinct word) as words
        from public.wa_warnings
        where device_id = p_device
        group by phone_number
        having count(*) > 1
        order by n desc, last_violation desc
        limit 10
      ) v
    ), '[]'::jsonb)
  );
$$;

-- Replaces the MongoDB TTL index; the app calls this periodically with the configured retention.
create or replace function public.wa_purge_message_logs(p_days int)
returns int
language sql as $$
  with deleted as (
    delete from public.wa_message_logs
    where created_at < now() - make_interval(days => p_days)
    returning 1
  )
  select count(*)::int from deleted;
$$;

revoke execute on function public.wa_device_status_counts() from public, anon, authenticated;
revoke execute on function public.wa_blocked_word_stats() from public, anon, authenticated;
revoke execute on function public.wa_warning_stats(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.wa_purge_message_logs(int) from public, anon, authenticated;
grant execute on function public.wa_device_status_counts() to service_role;
grant execute on function public.wa_blocked_word_stats() to service_role;
grant execute on function public.wa_warning_stats(uuid, timestamptz) to service_role;
grant execute on function public.wa_purge_message_logs(int) to service_role;

-- ---------------------------------------------------------------------------
-- Row level security
-- Every table has RLS on. Only the realtime-published tables get read policies, scoped
-- to the device owner (JWT `sub`) or an admin (JWT `app_role` claim).
-- ---------------------------------------------------------------------------

alter table public.wa_users enable row level security;
alter table public.wa_devices enable row level security;
alter table public.wa_blocklist_entries enable row level security;
alter table public.wa_blocked_words enable row level security;
alter table public.wa_warnings enable row level security;
alter table public.wa_message_logs enable row level security;
alter table public.wa_settings enable row level security;
alter table public.wa_audit_logs enable row level security;

revoke all on public.wa_users_with_device_counts, public.wa_devices_with_owner, public.wa_blocked_words_with_device,
  public.wa_message_logs_with_device, public.wa_warnings_with_device from anon, authenticated;

create or replace function public.wa_is_app_admin() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'app_role', '') in ('admin', 'super_admin');
$$;

create or replace function public.wa_owns_device(p_device uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.wa_devices where id = p_device and user_id = auth.uid());
$$;

create policy "owners and admins read devices" on public.wa_devices
  for select to authenticated
  using (user_id = auth.uid() or public.wa_is_app_admin());

create policy "owners and admins read warnings" on public.wa_warnings
  for select to authenticated
  using (public.wa_is_app_admin() or public.wa_owns_device(device_id));

create policy "owners and admins read message logs" on public.wa_message_logs
  for select to authenticated
  using (public.wa_is_app_admin() or public.wa_owns_device(device_id));

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.wa_devices, public.wa_warnings, public.wa_message_logs;
