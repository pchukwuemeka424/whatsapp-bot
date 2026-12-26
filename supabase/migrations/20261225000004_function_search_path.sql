-- Pin search_path on public functions so a role cannot redirect unqualified names.
alter function public.wa_set_updated_at() set search_path = public;
alter function public.wa_device_status_counts() set search_path = public;
alter function public.wa_blocked_word_stats() set search_path = public;
alter function public.wa_warning_stats(uuid, timestamptz) set search_path = public;
alter function public.wa_purge_message_logs(int) set search_path = public;
alter function public.wa_is_app_admin() set search_path = public;
alter function public.wa_daily_counts(uuid[], timestamptz) set search_path = public;
alter function public.wa_owns_device(uuid) set search_path = public;
