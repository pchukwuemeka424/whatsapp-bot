-- Store the active WhatsApp phone-number pairing code while status = 'pending'.
alter table public.wa_devices
  add column if not exists pairing_code text;
