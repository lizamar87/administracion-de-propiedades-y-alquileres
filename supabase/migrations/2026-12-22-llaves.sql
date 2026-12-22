-- Llaves entregadas al inquilino y devueltas al terminar.
alter table public.contratos
  add column if not exists llaves_entregadas int check (llaves_entregadas >= 0),
  add column if not exists llaves_devueltas int check (llaves_devueltas >= 0),
  add column if not exists llaves_detalle text not null default '';
