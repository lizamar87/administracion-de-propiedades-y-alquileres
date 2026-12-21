-- =====================================================================
-- Portal de propiedades: base de datos para Supabase
-- Cópialo completo en Supabase > SQL Editor > New query y pulsa "Run".
-- Puedes volver a ejecutarlo sin perder datos.
-- =====================================================================

-- ---------- Perfiles (uno por cada usuario que se registra) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null default '',
  telefono text default '',
  email text default '',
  tipo text not null default 'inquilino' check (tipo in ('inquilino','solicitante')),
  unidad text default '',
  rol text not null default 'cliente' check (rol in ('cliente','admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and rol = 'admin');
$$;

-- ---------- Ajustes de la administración (una sola fila) ----------
create table if not exists public.config (
  id int primary key default 1 check (id = 1),
  nombre text default 'Portal de propiedades',
  tel text default '',
  emer text default '',
  mail text default '',
  gracia int not null default 5,
  fijo numeric(10,2) not null default 50,
  diario numeric(10,2) not null default 0,
  maximo numeric(10,2) not null default 0,
  aviso int not null default 5,
  instr text default '',
  horario text default 'lunes a viernes, 9:00 a.m. a 5:00 p.m.'
);
alter table public.config add column if not exists dias2 int not null default 0;
alter table public.config add column if not exists fijo2 numeric(10,2) not null default 0;
alter table public.config add column if not exists horario text default 'lunes a viernes, 9:00 a.m. a 5:00 p.m.';
insert into public.config (id) values (1) on conflict do nothing;

-- ---------- Contratos (también sirven de invitación con código) ----------
create table if not exists public.contratos (
  id uuid primary key default gen_random_uuid(),
  inquilino uuid references public.profiles(id) on delete set null,
  nombre text not null,
  unidad text not null default '',
  renta numeric(10,2) not null default 0,
  dia int not null default 1 check (dia between 1 and 28),
  inicio date not null default date_trunc('month', now())::date,
  telefono text default '',
  codigo text unique,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Pagos registrados por la administración ----------
create table if not exists public.pagos (
  id uuid primary key default gen_random_uuid(),
  contrato uuid not null references public.contratos(id) on delete cascade,
  mes date not null,
  monto numeric(10,2) not null check (monto >= 0),
  fecha date not null default current_date,
  metodo text default '',
  nota text default '',
  created_at timestamptz not null default now()
);

-- ---------- Recargos eximidos ----------
create table if not exists public.exenciones (
  contrato uuid not null references public.contratos(id) on delete cascade,
  mes date not null,
  primary key (contrato, mes)
);

-- ---------- Avisos de pago que envía el inquilino ----------
create table if not exists public.avisos_pago (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  monto numeric(10,2) not null check (monto >= 0),
  fecha date not null,
  metodo text default '',
  referencia text default '',
  recibo text,
  estado text not null default 'Por confirmar' check (estado in ('Por confirmar','Confirmado','No recibido')),
  created_at timestamptz not null default now()
);

-- ---------- Solicitudes de servicio ----------
create table if not exists public.solicitudes (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  categoria text not null,
  urgencia text not null default 'Normal' check (urgencia in ('Normal','Urgente','Emergencia')),
  lugar text default '',
  horario text default '',
  descripcion text not null,
  permiso boolean not null default false,
  fotos jsonb not null default '[]'::jsonb,
  estado text not null default 'Recibida' check (estado in ('Recibida','Programada','En progreso','Completada','Cancelada')),
  visita date,
  nota_admin text default '',
  created_at timestamptz not null default now()
);

-- ---------- Documentos de requisitos ----------
create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  requisito text not null,
  nombre text not null,
  path text not null,
  tipo text default '',
  tamano bigint default 0,
  estado text not null default 'En revisión' check (estado in ('En revisión','Aprobado','Rechazado')),
  nota text default '',
  created_at timestamptz not null default now()
);

-- ---------- Solicitud de alquiler ----------
create table if not exists public.aplicaciones (
  usuario uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  datos jsonb not null default '{}'::jsonb,
  enviada date,
  estado text not null default 'Borrador' check (estado in ('Borrador','Recibida','En revisión','Falta información','Aprobada','Denegada')),
  nota text default '',
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- Reglas automáticas
-- =====================================================================

-- Al registrarse: crear el perfil y, si trae código, vincular su contrato.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
        c text := upper(trim(coalesce(m->>'codigo','')));
begin
  insert into public.profiles (id, nombre, telefono, email, tipo, unidad)
  values (new.id, coalesce(m->>'nombre',''), coalesce(m->>'telefono',''), new.email,
          case when m->>'tipo' = 'solicitante' then 'solicitante' else 'inquilino' end,
          coalesce(m->>'unidad',''))
  on conflict (id) do nothing;
  if c <> '' then
    update public.contratos set inquilino = new.id where codigo = c and inquilino is null;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Vincular un código después de registrarse.
create or replace function public.reclamar_codigo(p_codigo text) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then return false; end if;
  update public.contratos set inquilino = auth.uid()
   where codigo = upper(trim(p_codigo)) and inquilino is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- Un cliente no puede cambiarse el rol ni cambiar estados que decide la administración.
create or replace function public.proteger_campos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Cambios hechos desde el editor SQL (sin usuario) o por la administración pasan sin cambios.
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_table_name = 'profiles' then
    if tg_op = 'UPDATE' then new.rol := old.rol; new.id := old.id; end if;
  elsif tg_table_name = 'solicitudes' then
    if tg_op = 'INSERT' then new.estado := 'Recibida'; new.visita := null; new.nota_admin := '';
    else new := old; end if;
  elsif tg_table_name = 'documentos' then
    new.estado := 'En revisión'; new.nota := '';
    if tg_op = 'INSERT' then new.usuario := auth.uid(); end if;
  elsif tg_table_name = 'avisos_pago' then
    if tg_op = 'INSERT' then new.estado := 'Por confirmar'; new.usuario := auth.uid();
    else new := old; end if;
  elsif tg_table_name = 'aplicaciones' then
    new.usuario := auth.uid();
    if tg_op = 'UPDATE' then
      new.nota := old.nota;
      if old.enviada is not null then new.enviada := old.enviada; end if;
      new.estado := case when old.estado = 'Borrador' and new.enviada is not null then 'Recibida' else old.estado end;
    else
      new.nota := '';
      new.estado := case when new.enviada is not null then 'Recibida' else 'Borrador' end;
    end if;
    new.updated_at := now();
  end if;
  return new;
end $$;

drop trigger if exists proteger on public.profiles;
create trigger proteger before update on public.profiles for each row execute function public.proteger_campos();
drop trigger if exists proteger on public.solicitudes;
create trigger proteger before insert or update on public.solicitudes for each row execute function public.proteger_campos();
drop trigger if exists proteger on public.documentos;
create trigger proteger before insert or update on public.documentos for each row execute function public.proteger_campos();
drop trigger if exists proteger on public.avisos_pago;
create trigger proteger before insert or update on public.avisos_pago for each row execute function public.proteger_campos();
drop trigger if exists proteger on public.aplicaciones;
create trigger proteger before insert or update on public.aplicaciones for each row execute function public.proteger_campos();

-- =====================================================================
-- Permisos: cada cliente ve solo lo suyo; la administración ve todo.
-- =====================================================================
alter table public.profiles    enable row level security;
alter table public.config      enable row level security;
alter table public.contratos   enable row level security;
alter table public.pagos       enable row level security;
alter table public.exenciones  enable row level security;
alter table public.avisos_pago enable row level security;
alter table public.solicitudes enable row level security;
alter table public.documentos  enable row level security;
alter table public.aplicaciones enable row level security;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('profiles','config','contratos','pagos','exenciones','avisos_pago','solicitudes','documentos','aplicaciones')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

-- Perfiles
create policy "ver perfil" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "editar perfil" on public.profiles for update using (id = auth.uid() or public.is_admin());

-- Ajustes: los ve cualquier usuario con sesión; solo la administración los cambia
create policy "ver ajustes" on public.config for select using (auth.uid() is not null);
create policy "cambiar ajustes" on public.config for all using (public.is_admin()) with check (public.is_admin());

-- Contratos
create policy "ver contrato" on public.contratos for select using (inquilino = auth.uid() or public.is_admin());
create policy "admin contratos" on public.contratos for all using (public.is_admin()) with check (public.is_admin());

-- Pagos y exenciones
create policy "ver pagos" on public.pagos for select using (
  public.is_admin() or exists(select 1 from public.contratos c where c.id = contrato and c.inquilino = auth.uid()));
create policy "admin pagos" on public.pagos for all using (public.is_admin()) with check (public.is_admin());
create policy "ver exenciones" on public.exenciones for select using (
  public.is_admin() or exists(select 1 from public.contratos c where c.id = contrato and c.inquilino = auth.uid()));
create policy "admin exenciones" on public.exenciones for all using (public.is_admin()) with check (public.is_admin());

-- Avisos de pago, solicitudes, documentos y solicitud de alquiler
create policy "ver avisos" on public.avisos_pago for select using (usuario = auth.uid() or public.is_admin());
create policy "crear aviso" on public.avisos_pago for insert with check (usuario = auth.uid());
create policy "admin avisos" on public.avisos_pago for update using (public.is_admin());

create policy "ver solicitudes" on public.solicitudes for select using (usuario = auth.uid() or public.is_admin());
create policy "crear solicitud" on public.solicitudes for insert with check (usuario = auth.uid());
create policy "admin solicitudes" on public.solicitudes for update using (public.is_admin());
create policy "borrar solicitud" on public.solicitudes for delete using (public.is_admin());

create policy "ver documentos" on public.documentos for select using (usuario = auth.uid() or public.is_admin());
create policy "subir documento" on public.documentos for insert with check (usuario = auth.uid());
create policy "admin documentos" on public.documentos for update using (public.is_admin());
create policy "borrar documento" on public.documentos for delete using (
  public.is_admin() or (usuario = auth.uid() and estado <> 'Aprobado'));

create policy "ver aplicacion" on public.aplicaciones for select using (usuario = auth.uid() or public.is_admin());
create policy "crear aplicacion" on public.aplicaciones for insert with check (usuario = auth.uid());
create policy "editar aplicacion" on public.aplicaciones for update using (usuario = auth.uid() or public.is_admin());

-- =====================================================================
-- Archivos: carpeta privada por usuario en el almacén "documentos"
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('documentos', 'documentos', false, 20971520)
on conflict (id) do nothing;

drop policy if exists "archivos subir" on storage.objects;
drop policy if exists "archivos ver" on storage.objects;
drop policy if exists "archivos borrar" on storage.objects;
create policy "archivos subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "archivos ver" on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "archivos borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- =====================================================================
-- ÚLTIMO PASO (solo una vez): después de crear TU cuenta en la aplicación,
-- cambia el correo de abajo por el tuyo, selecciona solo esta línea y ejecútala:
--
--   update public.profiles set rol = 'admin' where email = 'TU-CORREO@ejemplo.com';
-- =====================================================================

-- Funciones internas: nadie las llama directamente desde la página.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.proteger_campos() from public, anon, authenticated;
revoke execute on function public.reclamar_codigo(text) from public, anon;
grant execute on function public.reclamar_codigo(text) to authenticated;

-- Instrucciones de pago por contrato (p. ej. inquilinos que pagan directo al dueño)
alter table public.contratos add column if not exists instr_pago text default '';
