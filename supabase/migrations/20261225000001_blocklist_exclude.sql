-- Allow users to exclude a contact from the blocklist without deleting the entry.
alter table public.wa_blocklist_entries
  add column if not exists is_excluded boolean not null default false;
