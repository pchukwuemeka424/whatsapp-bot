-- Console features: templates, schedules, notifications, onboarding, analytics.

alter table public.wa_users
  add column if not exists onboarding_dismissed boolean not null default false;

create table if not exists public.wa_message_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.wa_users (id) on delete cascade,
  name text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wa_message_templates_user_id_idx on public.wa_message_templates (user_id, created_at desc);

create table if not exists public.wa_scheduled_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.wa_users (id) on delete cascade,
  device_id uuid not null references public.wa_devices (id) on delete cascade,
  template_id uuid references public.wa_message_templates (id) on delete set null,
  phone_number text not null,
  body text not null,
  scheduled_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'sending', 'sent', 'failed', 'cancelled')),
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wa_scheduled_messages_due_idx
  on public.wa_scheduled_messages (status, scheduled_at);
create index if not exists wa_scheduled_messages_user_idx
  on public.wa_scheduled_messages (user_id, created_at desc);
create index if not exists wa_scheduled_messages_device_idx
  on public.wa_scheduled_messages (device_id, created_at desc);

create table if not exists public.wa_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.wa_users (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  href text,
  device_id uuid references public.wa_devices (id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists wa_notifications_user_idx
  on public.wa_notifications (user_id, created_at desc);

alter table public.wa_message_templates enable row level security;
alter table public.wa_scheduled_messages enable row level security;
alter table public.wa_notifications enable row level security;

create policy "owners read notifications" on public.wa_notifications
  for select to authenticated
  using (user_id = auth.uid() or public.wa_is_app_admin());

alter publication supabase_realtime add table public.wa_notifications;

create or replace function public.wa_daily_counts(p_device_ids uuid[], p_since timestamptz)
returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object('date', day, 'count', n) order by day)
      from (
        select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day, count(*)::int as n
        from public.wa_message_logs
        where created_at >= p_since
          and (p_device_ids is null or device_id = any(p_device_ids))
        group by day
      ) m
    ), '[]'::jsonb),
    'warnings', coalesce((
      select jsonb_agg(jsonb_build_object('date', day, 'count', n) order by day)
      from (
        select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day, count(*)::int as n
        from public.wa_warnings
        where created_at >= p_since
          and (p_device_ids is null or device_id = any(p_device_ids))
        group by day
      ) w
    ), '[]'::jsonb)
  );
$$;

revoke execute on function public.wa_daily_counts(uuid[], timestamptz) from public, anon, authenticated;
grant execute on function public.wa_daily_counts(uuid[], timestamptz) to service_role;
