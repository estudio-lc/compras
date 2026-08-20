-- Ejecutá esto en Supabase: tu proyecto > SQL Editor > New query > Run

create table if not exists kv_store (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now()
);

-- Habilita seguridad por fila (necesario en Supabase)
alter table kv_store enable row level security;

-- Estas políticas permiten que cualquiera con la URL y la clave anon
-- lea y escriba datos. Es lo más simple para compartir un link con
-- un cliente sin pedirle que se loguee. No uses esta tabla para datos
-- sensibles (contraseñas, tarjetas, etc.) — solo para las compras y
-- presupuestos de tus proyectos.
create policy "Cualquiera puede leer" on kv_store
  for select using (true);

create policy "Cualquiera puede insertar" on kv_store
  for insert with check (true);

create policy "Cualquiera puede actualizar" on kv_store
  for update using (true);
