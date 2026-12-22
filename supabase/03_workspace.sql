-- Aplicar somente após aprovação e backup. Nenhuma conta é incluída automaticamente.
begin;
create table public.karol_workspace_members (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.karol_workspace_members enable row level security;
revoke all on public.karol_workspace_members from public, anon, authenticated;

create function public.karol_workspace_enabled() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select from public.karol_workspace_members where user_id = auth.uid())
$$;
revoke all on function public.karol_workspace_enabled() from public, anon, authenticated;
grant execute on function public.karol_workspace_enabled() to authenticated;

alter table public.karol_records drop constraint karol_records_collection_check;
alter table public.karol_records add constraint karol_records_collection_check check (collection in (
  'events','tasks','ideas','notes','work','wishes','dailyItems','fitness',
  'projects','dailyOnce','fitnessChecks','fitnessCustom','workspace'));
alter policy karol_records_read on public.karol_records using (
  (select auth.uid()) = user_id and
  (collection <> 'workspace' or (select public.karol_workspace_enabled()))
);

create or replace function public.karol_apply(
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
      'projects','dailyOnce','fitnessChecks','fitnessCustom','workspace') or
    p_record is null or length(p_record) not between 1 and 512 or
    (p_next is not null and (jsonb_typeof(p_next) <> 'object' or
      (p_next->>'id') is distinct from p_record)) then
    raise exception 'Operação inválida' using errcode = '22023';
  end if;

  if p_collection = 'workspace' and not public.karol_workspace_enabled() then
    raise exception 'Conta sem acesso à central' using errcode = '42501';
  end if;

  if p_collection = 'workspace' and p_next is not null and (
    coalesce(p_next->>'type','') not in ('follow','opportunity','preferences','finance','debt','goal',
      'card','cardPayment','financeCategory','financeMethod','company','operations','staff','baby','babySettings','history','calendarSettings','workspaceSettings') or
    (p_next->>'type' = 'baby' and coalesce(p_next->>'category','') not in
      ('Enxoval','Quarto','Chá de bebê','Mala · Bebê','Mala · Mãe','Mala · Acompanhante','Mala · Documentos','Mala · Extras','Memória'))
  ) then
    raise exception 'Tipo de registro não habilitado' using errcode = '22023';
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

commit;
