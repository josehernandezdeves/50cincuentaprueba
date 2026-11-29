-- Tabla para persistir sesiones de WhatsApp (Baileys) por usuario
create table if not exists public.whatsapp_sessions (
  user_email text primary key,
  phone_number text,
  status text not null default 'disconnected' check (status in ('disconnected', 'pairing', 'connected')),
  pairing_code text,
  creds jsonb,
  keys jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.whatsapp_sessions enable row level security;

grant all on public.whatsapp_sessions to service_role;
