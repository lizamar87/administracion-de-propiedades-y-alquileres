-- Lanzamiento: los emails automáticos empiezan el 1 de enero de 2027 (hora de PR).
-- Para quitar la espera, vuelve a crear el job sin la línea "where".
select cron.alter_job((select jobid from cron.job where jobname = 'avisos-diarios'), command := $c$
  select net.http_post(
    url := 'https://plunrwergetdiwyoviap.supabase.co/functions/v1/avisos',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-token',(select token from private.cron)),
    body := '{}'::jsonb, timeout_milliseconds := 60000)
  where (now() at time zone 'America/Puerto_Rico')::date >= date '2027-01-01';
$c$);
