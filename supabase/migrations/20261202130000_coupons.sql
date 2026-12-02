-- Coupons system for RUNAS Gestión Inmobiliaria
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text not null default '',
  discount_type text not null default 'percentage' check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(10, 2) not null check (discount_value > 0),
  duration_type text not null default 'lifetime' check (duration_type in ('lifetime', 'limited')),
  duration_months integer check (duration_months is null or duration_months > 0),
  applicable_plans text[] not null default array['independiente_1975', 'inmobiliaria_5869', 'inmobiliaria_9735'],
  max_uses integer check (max_uses is null or max_uses > 0),
  times_used integer not null default 0,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.app_users
  add column if not exists coupon_code text,
  add column if not exists coupon_discount_type text,
  add column if not exists coupon_discount_value numeric(10, 2),
  add column if not exists coupon_duration_type text,
  add column if not exists coupon_duration_months integer,
  add column if not exists coupon_applicable_plans text[],
  add column if not exists coupon_expires_at timestamptz;
