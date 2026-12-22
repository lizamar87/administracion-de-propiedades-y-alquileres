-- Emails automáticos (función supabase/functions/avisos). Requiere el secreto RESEND_API_KEY en Supabase → Edge Functions → Secrets.
create extension if not exists pg_cron;
create extension if not exists pg_net;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
-- Token que solo conocen la base de datos y la función (nunca sale de la base de datos)
create table if not exists private.cron (id int primary key default 1 check (id = 1), token text not null default encode(gen_random_bytes(24), 'hex'));
insert into private.cron (id) values (1) on conflict do nothing;

-- Registro de emails enviados: la clave única evita enviar el mismo aviso dos veces
create table if not exists public.emails_enviados (
  id uuid primary key default gen_random_uuid(),
  clave text not null unique,
  tipo text not null,
  contrato uuid references public.contratos(id) on delete set null,
  destino text not null,
  asunto text not null default '',
  resend_id text,
  created_at timestamptz not null default now()
);
create index if not exists emails_enviados_contrato_tipo on public.emails_enviados (contrato, tipo, created_at desc);
alter table public.emails_enviados enable row level security;
drop policy if exists "admin emails" on public.emails_enviados;
create policy "admin emails" on public.emails_enviados for select using (public.is_admin());

create or replace function public.cron_token_ok(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.cron where token = t);
$$;
revoke execute on function public.cron_token_ok(text) from public, anon, authenticated;
grant execute on function public.cron_token_ok(text) to service_role;

-- Todos los días a las 9:00 a.m. de Puerto Rico (13:00 UTC)
select cron.unschedule(jobid) from cron.job where jobname = 'avisos-diarios';
select cron.schedule('avisos-diarios', '0 13 * * *', $$
  select net.http_post(
    url := 'https://plunrwergetdiwyoviap.supabase.co/functions/v1/avisos',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-token',(select token from private.cron)),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$$);
