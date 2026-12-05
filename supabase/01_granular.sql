-- Cutover. Execute somente depois da aprovação e do backup.
begin;
lock table public.karol_os_data in share row exclusive mode;

create table public.karol_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  collection text not null check (collection in (
    'events','tasks','ideas','notes','work','wishes','dailyItems','fitness',
    'projects','dailyOnce','fitnessChecks','fitnessCustom')),
  record_id text not null check (length(record_id) between 1 and 512),
  payload jsonb,
  revision bigint not null check (revision > 0),
  change_id bigint generated always as identity,
  primary key (user_id, collection, record_id),
  check (payload is null or
    (jsonb_typeof(payload) = 'object' and (payload->>'id') is not distinct from record_id))
);
create index on public.karol_records (user_id, change_id);

create table public.karol_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  collection text not null,
  record_id text not null,
  primary key (user_id, operation_id)
);

create table public.karol_sync_control (
  singleton boolean primary key check (singleton),
  enabled boolean not null
);
insert into public.karol_sync_control values (true, true);
alter table public.karol_sync_control enable row level security;

alter table public.karol_records enable row level security;
alter table public.karol_receipts enable row level security;
revoke all on public.karol_records, public.karol_receipts, public.karol_sync_control from public, anon, authenticated;
grant select on public.karol_records to authenticated;
create policy karol_records_read on public.karol_records for select to authenticated
  using ((select auth.uid()) = user_id);

-- Rejeita formatos que seriam descartados silenciosamente durante a conversão.
do $$
begin
  if exists (select from public.karol_os_data where jsonb_typeof(payload::jsonb) is distinct from 'object') then
    raise exception 'Snapshot legado incompatível';
  end if;
  if exists (
    select from public.karol_os_data cross join lateral jsonb_each(payload::jsonb) c
    where c.key in ('events','tasks','ideas','notes','work','wishes','dailyItems','fitness',
      'projects','dailyOnce','fitnessChecks','fitnessCustom')
      and jsonb_typeof(c.value) <> 'array'
  ) then
    raise exception 'Coleção legada incompatível';
  end if;
end $$;

with legacy as (
  select user_id, c.key as collection, x.item,
    case when c.key = 'fitnessChecks'
      then (x.item->>'date') || '|' || (x.item->>'name')
      else x.item->>'id'
    end as record_id
  from public.karol_os_data
  cross join lateral jsonb_each(payload::jsonb) c
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(c.value) = 'array' then c.value else '[]'::jsonb end
  ) x(item)
  where c.key in ('events','tasks','ideas','notes','work','wishes','dailyItems','fitness',
    'projects','dailyOnce','fitnessChecks','fitnessCustom')
)
insert into public.karol_records (user_id, collection, record_id, payload, revision)
select user_id, collection, record_id,
  case when jsonb_typeof(item) = 'object' then jsonb_set(item, '{id}', to_jsonb(record_id)) else item end, 1
from legacy;

-- Escritor único. O proprietário vem do JWT e tem de corresponder à fila do aparelho.
create function public.karol_apply(
  p_user uuid, p_operation uuid, p_collection text, p_record text,
  p_revision bigint, p_base jsonb, p_next jsonb, p_restore boolean default false
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  current_row public.karol_records%rowtype;
  receipt public.karol_receipts%rowtype;
begin
  if owner_id is null or owner_id is distinct from p_user then
    raise exception 'Conta inválida' using errcode = '42501';
  end if;
  if p_operation is null or p_revision is null or p_revision < 0 or
    p_collection is null or p_collection not in (
      'events','tasks','ideas','notes','work','wishes','dailyItems','fitness',
      'projects','dailyOnce','fitnessChecks','fitnessCustom') or
    p_record is null or length(p_record) not between 1 and 512 or
    (p_next is not null and (jsonb_typeof(p_next) <> 'object' or
      (p_next->>'id') is distinct from p_record)) then
    raise exception 'Operação inválida' using errcode = '22023';
  end if;

  perform 1 from public.karol_sync_control where singleton and enabled for share;
  if not found then
    raise exception 'Sincronização desativada' using errcode = '42501';
  end if;

  -- A ordem das revisões publicadas de uma conta segue a ordem dos commits.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('karol:' || owner_id::text, 0));
  select * into current_row from public.karol_records
    where user_id = owner_id and collection = p_collection and record_id = p_record;
  select * into receipt from public.karol_receipts
    where user_id = owner_id and operation_id = p_operation;
  if found then
    if (receipt.collection, receipt.record_id) is distinct from (p_collection, p_record) then
      raise exception 'Identificador de operação reutilizado' using errcode = '22023';
    end if;
    return jsonb_build_object('status','duplicate','row',to_jsonb(current_row));
  end if;

  if coalesce(current_row.revision, 0) <> p_revision or current_row.payload is distinct from p_base or
      (current_row.revision is not null and current_row.payload is null and
       p_next is not null and p_restore is distinct from true) then
    return jsonb_build_object('status','stale','row',to_jsonb(current_row));
  end if;

  if current_row.payload is distinct from p_next then
    insert into public.karol_records (user_id, collection, record_id, payload, revision)
    values (owner_id, p_collection, p_record, p_next, p_revision + 1)
    on conflict (user_id, collection, record_id) do update
      set payload = excluded.payload, revision = excluded.revision, change_id = default
    returning * into current_row;
  end if;
  insert into public.karol_receipts values (owner_id, p_operation, p_collection, p_record);
  return jsonb_build_object('status','applied','row',to_jsonb(current_row));
end $$;

revoke all on function public.karol_apply(uuid,uuid,text,text,bigint,jsonb,jsonb,boolean)
  from public, anon, authenticated;
grant execute on function public.karol_apply(uuid,uuid,text,text,bigint,jsonb,jsonb,boolean)
  to authenticated;
revoke insert, update, delete, truncate on public.karol_os_data from public, anon, authenticated;
commit;
