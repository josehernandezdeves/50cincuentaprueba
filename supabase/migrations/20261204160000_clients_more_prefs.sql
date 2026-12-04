-- Additional client preferences: property type, bathrooms, floor, private note
alter table public.clients
  add column if not exists desired_property_type text,
  add column if not exists desired_bathrooms integer,
  add column if not exists desired_floor text,
  add column if not exists private_note text;
