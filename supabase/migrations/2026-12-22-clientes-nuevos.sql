-- Clientes nuevos: formulario público (app/cita.html), sin cuenta.
-- El público solo puede enviar por la función enviar_prospecto; no puede leer ni tocar la tabla.
create table if not exists public.prospectos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('Alquilar','Comprar','Vender','Inquilino')),
  nombre text not null,
  telefono text not null,
  email text not null default '',
  contacto text not null default 'Llamada' check (contacto in ('Llamada','Texto','WhatsApp')),
  propiedad text not null default '',
  pueblo text not null default '',
  presupuesto text not null default '',
  cuando text not null default '',
  dias text not null default '',
  horas text not null default '',
  mensaje text not null default '',
  estado text not null default 'Nuevo' check (estado in ('Nuevo','Contactado','Cita coordinada','Cerrado')),
  nota text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists prospectos_fecha on public.prospectos (created_at desc);

alter table public.prospectos enable row level security;
revoke all on public.prospectos from anon, authenticated;
grant select, update, delete on public.prospectos to authenticated;
grant select on public.prospectos to service_role;
drop policy if exists "admin prospectos" on public.prospectos;
create policy "admin prospectos" on public.prospectos for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Única entrada pública: valida, recorta los textos y limita los envíos repetidos.
create or replace function public.enviar_prospecto(p jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_nombre text := left(trim(coalesce(p->>'nombre','')), 120);
  v_tel text := right(regexp_replace(coalesce(p->>'telefono',''), '\D', '', 'g'), 10);
  v_email text := left(lower(trim(coalesce(p->>'email',''))), 160);
begin
  -- Campo trampa: las personas no lo ven; si viene lleno es un robot.
  if coalesce(p->>'web','') <> '' then return true; end if;
  if length(v_nombre) < 2 then raise exception 'Escribe tu nombre.'; end if;
  if length(v_tel) <> 10 then raise exception 'Escribe un teléfono de 10 dígitos.'; end if;
  if v_email <> '' and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Revisa el correo electrónico.'; end if;
  if coalesce(p->>'tipo','') not in ('Alquilar','Comprar','Vender','Inquilino') then raise exception 'Escoge en qué te podemos ayudar.'; end if;
  if (select count(*) from public.prospectos where telefono = v_tel and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.prospectos where created_at > now() - interval '1 hour') >= 40 then
    raise exception 'Ya recibimos varias solicitudes. Llámanos al 787-671-7343.';
  end if;
  insert into public.prospectos (tipo, nombre, telefono, email, contacto, propiedad, pueblo, presupuesto, cuando, dias, horas, mensaje)
  values (p->>'tipo', v_nombre, v_tel, v_email,
    case when p->>'contacto' in ('Llamada','Texto','WhatsApp') then p->>'contacto' else 'Llamada' end,
    left(trim(coalesce(p->>'propiedad','')), 200), left(trim(coalesce(p->>'pueblo','')), 120),
    left(trim(coalesce(p->>'presupuesto','')), 80), left(trim(coalesce(p->>'cuando','')), 60),
    left(trim(coalesce(p->>'dias','')), 120), left(trim(coalesce(p->>'horas','')), 120),
    left(trim(coalesce(p->>'mensaje','')), 1500));
  return true;
end $$;
revoke execute on function public.enviar_prospecto(jsonb) from public;
grant execute on function public.enviar_prospecto(jsonb) to anon, authenticated;

-- Aviso por email a la administración al recibir una solicitud (función "clientes-nuevos").
-- Si el aviso falla, la solicitud queda guardada igual.
create or replace function public.avisar_prospecto() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform net.http_post(
      url := 'https://plunrwergetdiwyoviap.supabase.co/functions/v1/clientes-nuevos?id=' || new.id,
      headers := jsonb_build_object('Content-Type','application/json','x-cron-token',(select token from private.cron)),
      body := '{}'::jsonb, timeout_milliseconds := 30000);
  exception when others then
    raise warning 'aviso de prospecto: %', sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.avisar_prospecto() from public, anon, authenticated;
drop trigger if exists avisar on public.prospectos;
create trigger avisar after insert on public.prospectos for each row execute function public.avisar_prospecto();

drop trigger if exists historial on public.prospectos;
create trigger historial after update or delete on public.prospectos for each row execute function public.anotar_historial();
