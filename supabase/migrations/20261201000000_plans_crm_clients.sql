-- 1. Planes y límites de asesores en app_users
alter table public.app_users
  add column if not exists plan_type text not null default 'independiente_1975',
  add column if not exists max_agents integer not null default 1;

update public.app_users
set plan_type = 'inmobiliaria_9735', max_agents = 30
where email = 'imjantheralf@gmail.com';

-- 2. Tabla de clientes atendidos por asesores / inmobiliarias
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  advisor_email text not null,
  agency_id uuid references public.app_users(id) on delete set null,
  client_name text not null,
  client_phone text not null default '',
  interest_notes text not null default '',
  property_refs text[] not null default '{}',
  status text not null default 'En seguimiento',
  created_at timestamptz not null default now()
);

alter table public.clients enable row level security;

drop policy if exists "Lectura publica de clientes" on public.clients;
create policy "Lectura publica de clientes"
  on public.clients for select using (true);

grant select on public.clients to anon, authenticated;
grant all on public.clients to service_role;
