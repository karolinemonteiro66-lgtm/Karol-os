-- Retorno à versão 3.6. Requer aprovação, backup e drenagem das filas.
begin;
lock table public.karol_os_data in share row exclusive mode;
revoke execute on function public.karol_apply(uuid,uuid,text,text,bigint,jsonb,jsonb,boolean)
  from authenticated;
revoke select on public.karol_records from authenticated;
-- Aguarda as gravações em curso e impede escritas até o fim da projeção.
update public.karol_sync_control set enabled = false where singleton;
lock table public.karol_records, public.karol_receipts in access exclusive mode;

with collections(name) as (values ('events'),('tasks'),('ideas'),('notes'),('work'),
  ('wishes'),('dailyItems'),('fitness'),('projects'),('dailyOnce'),('fitnessChecks'),('fitnessCustom')),
owners as (
  select user_id from public.karol_os_data union select user_id from public.karol_records
), grouped as (
  select user_id, collection, jsonb_agg(payload order by change_id) as items
  from public.karol_records where payload is not null group by user_id, collection
), snapshots as (
  select o.user_id, jsonb_object_agg(c.name, coalesce(g.items,'[]'::jsonb)) as payload
  from owners o cross join collections c
  left join grouped g on g.user_id = o.user_id and g.collection = c.name
  group by o.user_id
)
insert into public.karol_os_data (user_id, payload, updated_at)
select s.user_id, coalesce(l.payload::jsonb,'{}'::jsonb) || s.payload, now()
from snapshots s left join public.karol_os_data l using (user_id)
on conflict (user_id) do update set payload = excluded.payload, updated_at = excluded.updated_at;

grant select, insert, update on public.karol_os_data to authenticated;
commit;
