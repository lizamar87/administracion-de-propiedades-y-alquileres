-- Cuenta del dueño para recibir pagos (solo administración y el propio dueño la ven)
-- e historial de cambios (quién hizo qué). Aplicado en producción como
-- migraciones "cuentas_pago_duenos" e "historial_de_cambios".

create table if not exists public.cuentas_pago (
  propietario uuid primary key references public.propietarios(id) on delete cascade,
  metodo text not null default 'Depósito directo' check (metodo in ('Depósito directo','ATH Móvil','Cheque')),
  banco text not null default '',
  tipo text not null default '' check (tipo in ('','Cheques','Ahorros')),
  numero text not null default '',
  ruta text not null default '',
  titular text not null default '',
  ath text not null default '',
  nota text not null default '',
  updated_at timestamptz not null default now()
);
create or replace function public.soy_este_dueno(d uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.propietarios where id = d and usuario = auth.uid());
$$;
revoke execute on function public.soy_este_dueno(uuid) from public, anon;
grant execute on function public.soy_este_dueno(uuid) to authenticated;
alter table public.cuentas_pago enable row level security;
drop policy if exists "ver cuenta pago" on public.cuentas_pago;
drop policy if exists "crear cuenta pago" on public.cuentas_pago;
drop policy if exists "editar cuenta pago" on public.cuentas_pago;
drop policy if exists "borrar cuenta pago" on public.cuentas_pago;
create policy "ver cuenta pago" on public.cuentas_pago for select using (public.is_admin() or public.soy_este_dueno(propietario));
create policy "crear cuenta pago" on public.cuentas_pago for insert with check (public.is_admin() or public.soy_este_dueno(propietario));
create policy "editar cuenta pago" on public.cuentas_pago for update using (public.is_admin() or public.soy_este_dueno(propietario)) with check (public.is_admin() or public.soy_este_dueno(propietario));
create policy "borrar cuenta pago" on public.cuentas_pago for delete using (public.is_admin());

create table if not exists public.historial (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  usuario uuid,
  quien text not null default '',
  tabla text not null,
  accion text not null,
  registro text,
  cambios jsonb not null default '{}'::jsonb
);
create index if not exists historial_fecha on public.historial (created_at desc);
alter table public.historial enable row level security;
drop policy if exists "ver historial" on public.historial;
create policy "ver historial" on public.historial for select using (public.is_admin());

create or replace function public.anotar_historial() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) else '{}'::jsonb end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) else '{}'::jsonb end;
  d jsonb := '{}'::jsonb; k text; r jsonb;
  ocultos text[] := array['numero','ruta','ath','token'];
begin
  r := case when tg_op = 'DELETE' then o else n end;
  for k in select jsonb_object_keys(case when tg_op = 'DELETE' then o else n end) loop
    continue when k in ('updated_at','created_at');
    if tg_op = 'UPDATE' and (o -> k) is not distinct from (n -> k) then continue; end if;
    if k = any(ocultos) then
      d := d || jsonb_build_object(k, 'cambiado');
    elsif tg_op = 'UPDATE' then
      d := d || jsonb_build_object(k, jsonb_build_array(o -> k, n -> k));
    else
      d := d || jsonb_build_object(k, r -> k);
    end if;
  end loop;
  if tg_op = 'UPDATE' and d = '{}'::jsonb then return null; end if;
  insert into public.historial (usuario, quien, tabla, accion, registro, cambios)
  values (auth.uid(),
          coalesce((select nombre from public.profiles where id = auth.uid()), case when auth.uid() is null then 'Sistema' else '' end),
          tg_table_name, tg_op,
          coalesce(r ->> 'id', r ->> 'contrato', r ->> 'propietario'),
          d);
  return null;
end $$;
revoke execute on function public.anotar_historial() from public, anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['contratos','pagos','exenciones','propietarios','fotos_estado','cargos_adm','pagos_adm','remesas','cuentas_pago','config','solicitudes','documentos','avisos_pago','profiles','aplicaciones'] loop
    execute format('drop trigger if exists historial on public.%I', t);
    execute format('create trigger historial after insert or update or delete on public.%I for each row execute function public.anotar_historial()', t);
  end loop;
end $$;
