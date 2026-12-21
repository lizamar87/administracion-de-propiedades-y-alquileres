-- =====================================================================
-- Dueños, vencimiento de contratos, contrato firmado (PDF) y fotos
-- de entrega y devolución de la propiedad.
-- Se puede ejecutar más de una vez sin perder datos.
-- =====================================================================

-- Un perfil puede ser también de un dueño (arrendador)
alter table public.profiles drop constraint if exists profiles_tipo_check;
alter table public.profiles add constraint profiles_tipo_check
  check (tipo in ('inquilino','solicitante','propietario'));

-- ---------- Dueños de las propiedades ----------
create table if not exists public.propietarios (
  id uuid primary key default gen_random_uuid(),
  usuario uuid unique references public.profiles(id) on delete set null,
  nombre text not null,
  email text default '',
  telefono text default '',
  codigo text unique,
  nota text default '',
  created_at timestamptz not null default now()
);

-- ---------- Datos nuevos del contrato ----------
alter table public.contratos add column if not exists fin date;
alter table public.contratos add column if not exists administrada boolean not null default true;
alter table public.contratos add column if not exists email text default '';
alter table public.contratos add column if not exists propietario uuid references public.propietarios(id) on delete set null;
alter table public.contratos add column if not exists deposito numeric(10,2) not null default 0;
alter table public.contratos add column if not exists pdf_path text;
alter table public.contratos add column if not exists pdf_nombre text default '';

-- ---------- Fotos del estado de la propiedad ----------
create table if not exists public.fotos_estado (
  id uuid primary key default gen_random_uuid(),
  contrato uuid not null references public.contratos(id) on delete cascade,
  etapa text not null check (etapa in ('entrega','devolucion')),
  path text not null,
  nombre text default '',
  nota text default '',
  created_at timestamptz not null default now()
);

-- ---------- ¿Quién puede ver un contrato? ----------
-- Su inquilino y su dueño (además de la administración).
create or replace function public.es_mi_contrato(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.contratos k
    left join public.propietarios p on p.id = k.propietario
    where k.id = c and (k.inquilino = auth.uid() or p.usuario = auth.uid()));
$$;

-- ¿El usuario con sesión es el dueño de la propiedad que alquila este inquilino?
create or replace function public.soy_dueno_de(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.contratos k
    join public.propietarios p on p.id = k.propietario
    where k.inquilino = u and p.usuario = auth.uid());
$$;

-- ---------- Registro con código: sirve para inquilinos y para dueños ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
        c text := upper(trim(coalesce(m->>'codigo','')));
        dueno boolean;
begin
  dueno := c <> '' and exists(select 1 from public.propietarios where codigo = c and usuario is null);
  insert into public.profiles (id, nombre, telefono, email, tipo, unidad)
  values (new.id, coalesce(m->>'nombre',''), coalesce(m->>'telefono',''), new.email,
          case when dueno then 'propietario' when m->>'tipo' = 'solicitante' then 'solicitante' else 'inquilino' end,
          coalesce(m->>'unidad',''))
  on conflict (id) do nothing;
  if c <> '' then
    update public.contratos set inquilino = new.id where codigo = c and inquilino is null;
    update public.propietarios set usuario = new.id where codigo = c and usuario is null;
  end if;
  return new;
end $$;

create or replace function public.reclamar_codigo(p_codigo text) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int; d int; c text := upper(trim(p_codigo));
begin
  if auth.uid() is null then return false; end if;
  update public.contratos set inquilino = auth.uid() where codigo = c and inquilino is null;
  get diagnostics n = row_count;
  if exists(select 1 from public.propietarios where usuario = auth.uid()) then d := 0;
  else
    update public.propietarios set usuario = auth.uid() where codigo = c and usuario is null;
    get diagnostics d = row_count;
    if d > 0 then update public.profiles set tipo = 'propietario' where id = auth.uid(); end if;
  end if;
  return n + d > 0;
end $$;

-- ---------- Permisos ----------
alter table public.propietarios enable row level security;
alter table public.fotos_estado enable row level security;

drop policy if exists "ver dueno" on public.propietarios;
drop policy if exists "admin duenos" on public.propietarios;
create policy "ver dueno" on public.propietarios for select using (usuario = auth.uid() or public.is_admin());
create policy "admin duenos" on public.propietarios for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ver fotos estado" on public.fotos_estado;
drop policy if exists "admin fotos estado" on public.fotos_estado;
create policy "ver fotos estado" on public.fotos_estado for select using (public.is_admin() or public.es_mi_contrato(contrato));
create policy "admin fotos estado" on public.fotos_estado for all using (public.is_admin()) with check (public.is_admin());

-- El dueño ve el contrato, los pagos, las exenciones, las solicitudes de servicio,
-- la solicitud de alquiler y el perfil de su inquilino.
drop policy if exists "ver contrato" on public.contratos;
create policy "ver contrato" on public.contratos for select using (public.is_admin() or public.es_mi_contrato(id));
drop policy if exists "ver pagos" on public.pagos;
create policy "ver pagos" on public.pagos for select using (public.is_admin() or public.es_mi_contrato(contrato));
drop policy if exists "ver exenciones" on public.exenciones;
create policy "ver exenciones" on public.exenciones for select using (public.is_admin() or public.es_mi_contrato(contrato));
drop policy if exists "ver perfil" on public.profiles;
create policy "ver perfil" on public.profiles for select using (id = auth.uid() or public.is_admin() or public.soy_dueno_de(id));
drop policy if exists "ver solicitudes" on public.solicitudes;
create policy "ver solicitudes" on public.solicitudes for select using (usuario = auth.uid() or public.is_admin() or public.soy_dueno_de(usuario));
drop policy if exists "ver aplicacion" on public.aplicaciones;
create policy "ver aplicacion" on public.aplicaciones for select using (usuario = auth.uid() or public.is_admin() or public.soy_dueno_de(usuario));

-- Archivos que la administración comparte: el contrato firmado y las fotos de estado,
-- y las fotos de las solicitudes de servicio para el dueño.
-- Cada consulta respeta los permisos de arriba, así que solo abre lo que la persona puede ver.
drop policy if exists "archivos compartidos" on storage.objects;
create policy "archivos compartidos" on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (
    exists(select 1 from public.contratos c where c.pdf_path = name)
    or exists(select 1 from public.fotos_estado f where f.path = name)
    or exists(select 1 from public.solicitudes s, jsonb_array_elements(s.fotos) e where e->>'path' = name)));

revoke execute on function public.es_mi_contrato(uuid) from public, anon;
revoke execute on function public.soy_dueno_de(uuid) from public, anon;
grant execute on function public.es_mi_contrato(uuid) to authenticated;
grant execute on function public.soy_dueno_de(uuid) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.reclamar_codigo(text) from public, anon;
grant execute on function public.reclamar_codigo(text) to authenticated;

-- ---------- Cargo mensual de administración (lo ven solo la administración y el dueño) ----------
create table if not exists public.cargos_adm (
  contrato uuid primary key references public.contratos(id) on delete cascade,
  monto numeric(10,2) not null default 0 check (monto >= 0),
  updated_at timestamptz not null default now()
);
create or replace function public.soy_dueno_contrato(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.contratos k join public.propietarios p on p.id = k.propietario
    where k.id = c and p.usuario = auth.uid());
$$;
revoke execute on function public.soy_dueno_contrato(uuid) from public, anon;
grant execute on function public.soy_dueno_contrato(uuid) to authenticated;
alter table public.cargos_adm enable row level security;
drop policy if exists "ver cargo" on public.cargos_adm;
drop policy if exists "admin cargo" on public.cargos_adm;
create policy "ver cargo" on public.cargos_adm for select using (public.is_admin() or public.soy_dueno_contrato(contrato));
create policy "admin cargo" on public.cargos_adm for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Cuentas con el dueño ----------
-- cobro: 'ps' = el inquilino paga a Property Solutions; 'dueno' = el inquilino paga directo al dueño.
alter table public.contratos add column if not exists cobro text not null default 'ps';
alter table public.contratos drop constraint if exists contratos_cobro_check;
alter table public.contratos add constraint contratos_cobro_check check (cobro in ('ps','dueno'));

-- Cargos de administración que el dueño le paga a Property Solutions (cuando el inquilino le paga al dueño)
create table if not exists public.pagos_adm (
  id uuid primary key default gen_random_uuid(),
  contrato uuid not null references public.contratos(id) on delete cascade,
  mes date not null,
  monto numeric(10,2) not null default 0 check (monto >= 0),
  fecha date not null default current_date,
  metodo text default '',
  nota text default '',
  created_at timestamptz not null default now(),
  unique (contrato, mes)
);
-- Dinero que Property Solutions le envía al dueño (renta cobrada menos el cargo)
create table if not exists public.remesas (
  id uuid primary key default gen_random_uuid(),
  contrato uuid not null references public.contratos(id) on delete cascade,
  mes date not null,
  cobrado numeric(10,2) not null default 0,
  cargo numeric(10,2) not null default 0,
  monto numeric(10,2) not null default 0,
  fecha date not null default current_date,
  metodo text default '',
  nota text default '',
  created_at timestamptz not null default now(),
  unique (contrato, mes)
);
alter table public.pagos_adm enable row level security;
alter table public.remesas enable row level security;
drop policy if exists "ver pagos adm" on public.pagos_adm;
drop policy if exists "admin pagos adm" on public.pagos_adm;
drop policy if exists "ver remesas" on public.remesas;
drop policy if exists "admin remesas" on public.remesas;
create policy "ver pagos adm" on public.pagos_adm for select using (public.is_admin() or public.soy_dueno_contrato(contrato));
create policy "admin pagos adm" on public.pagos_adm for all using (public.is_admin()) with check (public.is_admin());
create policy "ver remesas" on public.remesas for select using (public.is_admin() or public.soy_dueno_contrato(contrato));
create policy "admin remesas" on public.remesas for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Revisar el código antes de crear la cuenta (solo responde sí o no) ----------
create or replace function public.codigo_valido(p_codigo text, p_tipo text) returns boolean
language sql stable security definer set search_path = public as $$
  select case p_tipo
    when 'propietario' then exists(select 1 from public.propietarios where codigo = upper(trim(p_codigo)) and usuario is null)
    when 'inquilino' then exists(select 1 from public.contratos where codigo = upper(trim(p_codigo)) and inquilino is null)
    else false end;
$$;
revoke execute on function public.codigo_valido(text, text) from public;
grant execute on function public.codigo_valido(text, text) to anon, authenticated;
