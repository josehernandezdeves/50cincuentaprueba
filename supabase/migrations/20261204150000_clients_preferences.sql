-- Client search preferences (investment range, desired zone, desired features)
alter table public.clients
  add column if not exists investment_min numeric(12, 2),
  add column if not exists investment_max numeric(12, 2),
  add column if not exists desired_zone text,
  add column if not exists desired_features text[] default '{}',
  add column if not exists updated_at timestamptz not null default now();
