-- 1. Tabla de usuarios (Inmobiliarias, Agentes hijos, Agentes independientes)
create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  full_name text not null,
  role text not null check (role in ('inmobiliaria', 'agente', 'independiente')),
  agency_name text,
  parent_user_id uuid references public.app_users(id) on delete set null,
  is_active boolean not null default true,
  is_admin boolean not null default false,
  subscription_status text not null default 'trial' check (subscription_status in ('active', 'pending', 'inactive', 'trial')),
  created_at timestamptz not null default now()
);

-- 2. Columnas de propietario y datos regionales/catastrales en properties
alter table public.properties
  add column if not exists owner_email text not null default 'imjantheralf@gmail.com',
  add column if not exists cadastral_latam text,
  add column if not exists cadastral_eu text,
  add column if not exists cadastral_us text,
  add column if not exists zoning_latam text,
  add column if not exists zoning_eu text,
  add column if not exists zoning_us text,
  add column if not exists annual_tax_usd integer;

-- 3. RLS y permisos para app_users
alter table public.app_users enable row level security;

drop policy if exists "Lectura publica de usuarios" on public.app_users;
create policy "Lectura publica de usuarios"
  on public.app_users for select
  using (true);

grant select on public.app_users to anon, authenticated;
grant all on public.app_users to service_role;

-- 4. Semilla inicial: nuestro usuario inmobiliaria principal + ejemplos
insert into public.app_users (email, full_name, role, agency_name, is_active, is_admin, subscription_status)
values
  ('imjantheralf@gmail.com', 'Inmobiliaria 50cincuenta', 'inmobiliaria', '50cincuenta Inmobiliaria', true, true, 'active'),
  ('carlos.agente@50cincuenta.com', 'Carlos Mendoza', 'agente', '50cincuenta Inmobiliaria', true, false, 'active'),
  ('laura.independiente@gmail.com', 'Laura Gómez', 'independiente', null, true, false, 'trial')
on conflict (email) do nothing;

-- Vincular agente hijo a la inmobiliaria principal
update public.app_users child
set parent_user_id = parent.id
from public.app_users parent
where child.email = 'carlos.agente@50cincuenta.com'
  and parent.email = 'imjantheralf@gmail.com'
  and child.parent_user_id is null;
