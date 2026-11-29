-- Programa el insert diario en public.updates. 15:00 UTC = 09:00 hora de México.
-- La tabla la crea Prisma (modelo Update).

create or replace function public.touch_daily_update()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.updates (note) values ('keepalive');
  delete from public.updates where created_at < now() - interval '45 days';
  -- La petición sale a la API del proyecto. Supabase cuenta esas llamadas como actividad.
  perform net.http_get(
    'https://kjwkawcjrlfjjulaidhu.supabase.co/rest/v1/',
    '{}'::jsonb,
    '{"user-agent":"icsf-daily-update"}'::jsonb,
    5000
  );
end;
$$;

do $$
declare
  existing bigint;
begin
  select jobid into existing from cron.job where jobname = 'daily-update';
  if existing is not null then
    perform cron.unschedule(existing);
  end if;
end $$;

select cron.schedule(
  'daily-update',
  '0 15 * * *',
  $$select public.touch_daily_update();$$
);
