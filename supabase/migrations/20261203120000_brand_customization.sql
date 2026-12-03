-- Agency brand customization (logo & colors) for users and shared selections
alter table public.app_users
  add column if not exists brand_logo_url text,
  add column if not exists brand_primary_color text,
  add column if not exists brand_secondary_color text;

alter table public.client_selections
  add column if not exists sender_name text,
  add column if not exists sender_logo_url text,
  add column if not exists sender_primary_color text,
  add column if not exists sender_secondary_color text;

-- Set 50Cincuenta branding for admin owner
update public.app_users
set
  agency_name = 'Inmobiliaria 50Cincuenta',
  brand_logo_url = '/50c-logo.svg',
  brand_primary_color = '#1E3A5F',
  brand_secondary_color = '#2563EB'
where lower(email) = 'wuenseslarez50cnegocios@gmail.com';
