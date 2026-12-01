-- Pines personales de publicaciones de MercadoLibre por usuario
create table if not exists public.user_ml_pins (
  id uuid primary key default gen_random_uuid(),
  user_email text not null,
  ml_id text not null,
  title text not null,
  url text not null,
  snippet text not null default '',
  price_text text,
  location_text text,
  phone text,
  operation text,
  created_at timestamptz not null default now(),
  unique (user_email, ml_id)
);

alter table public.user_ml_pins enable row level security;

drop policy if exists "Lectura publica de pines ML" on public.user_ml_pins;
create policy "Lectura publica de pines ML"
  on public.user_ml_pins for select using (true);

grant select on public.user_ml_pins to anon, authenticated;
grant all on public.user_ml_pins to service_role;
