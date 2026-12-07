-- Editorial sketches only. No relation to content, publication, email or portal queues.
create table public.kw_social_monthly_plans (
 project_id uuid not null references public.kw_projects(id) on delete cascade,
 month date not null check (month >= date '2000-01-01' and month < date '2100-01-01' and extract(day from month)=1),
 version integer not null check(version>0),
 target integer not null check(target between 1 and 36),
 pieces jsonb not null check(jsonb_typeof(pieces)='array'),
 updated_at timestamptz not null default now(),
 primary key(project_id,month)
);
alter table public.kw_social_monthly_plans enable row level security;
revoke all on public.kw_social_monthly_plans from public,anon,authenticated;

create function kw_private.monthly_plan_access(p_workspace uuid,p_project uuid)
returns text language sql stable security definer set search_path=''
as $$
 select case when p.archived then 'read' else 'edit' end
 from public.kw_projects p
 join public.kw_workspace_members wm on wm.workspace_id=p.workspace_id and wm.user_id=(select auth.uid())
 where p.id=p_project and p.workspace_id=p_workspace and p.app_key='social'
   and wm.role in ('owner','admin');
$$;
revoke all on function kw_private.monthly_plan_access(uuid,uuid) from public,anon,authenticated;

create function public.kw_get_social_monthly_plan(p_workspace uuid,p_project uuid,p_month date)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare access text; saved public.kw_social_monthly_plans;
begin
 access:=kw_private.monthly_plan_access(p_workspace,p_project);
 if access is null then raise exception 'Plan no disponible' using errcode='42501'; end if;
 if p_month is null or not(p_month>=date '2000-01-01' and p_month<date '2100-01-01') or extract(day from p_month)<>1 then
  raise exception 'Mes no válido' using errcode='22023'; end if;
 select * into saved from public.kw_social_monthly_plans where project_id=p_project and month=p_month;
 return jsonb_build_object('target',coalesce(saved.target,12),'pieces',coalesce(saved.pieces,'[]'::jsonb),
   'version',coalesce(saved.version,0),'canEdit',access='edit');
end $$;

create function public.kw_save_social_monthly_plan(p_workspace uuid,p_project uuid,p_month date,p_version integer,p_target integer,p_pieces jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare saved public.kw_social_monthly_plans; item jsonb; s integer; seen_slots integer[]:='{}'; seen_ids text[]:='{}'; d date;
begin
 if kw_private.monthly_plan_access(p_workspace,p_project) is distinct from 'edit' then
  raise exception 'No tienes permiso para modificar este plan' using errcode='42501'; end if;
 if p_month is null or not(p_month>=date '2000-01-01' and p_month<date '2100-01-01') or extract(day from p_month)<>1
  or p_version is null or p_version<0 or p_target is null or p_target not between 1 and 36
  or p_pieces is null or jsonb_typeof(p_pieces)<>'array' then
  raise exception 'Plan no válido' using errcode='22023'; end if;
 if jsonb_array_length(p_pieces)>p_target or octet_length(p_pieces::text)>33000 then
  raise exception 'El plan supera su capacidad' using errcode='22023'; end if;
 for item in select value from jsonb_array_elements(p_pieces) loop
  if jsonb_typeof(item)<>'object' then raise exception 'Pieza no válida' using errcode='22023'; end if;
  if not(item ?& array['slot','id','title','date','format','done'])
   or item - array['slot','id','title','date','format','done']<>'{}'::jsonb
   or jsonb_typeof(item->'slot')<>'number' or (item->>'slot') !~ '^[0-9]{1,2}$'
   or jsonb_typeof(item->'id')<>'string' or (item->>'id') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
   or jsonb_typeof(item->'title')<>'string' or char_length(btrim(item->>'title')) not between 1 and 100
   or jsonb_typeof(item->'format')<>'string' or item->>'format' not in ('post','carousel','reel','story')
   or jsonb_typeof(item->'date')<>'string' or (item->>'date') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
   or jsonb_typeof(item->'done')<>'array' then
   raise exception 'Pieza no válida' using errcode='22023'; end if;
  if jsonb_array_length(item->'done')>4 or
   exists(select 1 from jsonb_array_elements(item->'done') v where v not in ('"capture"'::jsonb,'"design"'::jsonb,'"copy"'::jsonb,'"approval"'::jsonb))
   or (select count(distinct v) from jsonb_array_elements(item->'done') v)<>jsonb_array_length(item->'done') then
   raise exception 'Lista de producción no válida' using errcode='22023'; end if;
  d:=(item->>'date')::date; s:=(item->>'slot')::integer;
  if d<p_month or d>=p_month+interval '1 month' or s>=p_target
    or s=any(seen_slots) or item->>'id'=any(seen_ids) then
   raise exception 'Fecha o posición fuera del plan o duplicada' using errcode='22023'; end if;
  seen_slots:=array_append(seen_slots,s);seen_ids:=array_append(seen_ids,item->>'id');
 end loop;
 if p_version=0 then
  insert into public.kw_social_monthly_plans(project_id,month,version,target,pieces)
  values(p_project,p_month,1,p_target,p_pieces) on conflict do nothing returning * into saved;
 else
  update public.kw_social_monthly_plans set version=version+1,target=p_target,pieces=p_pieces,updated_at=now()
  where project_id=p_project and month=p_month and version=p_version returning * into saved;
 end if;
 if not found then raise exception 'Otra sesión cambió el plan. Recarga antes de guardar.' using errcode='40001'; end if;
 return jsonb_build_object('target',saved.target,'pieces',saved.pieces,'version',saved.version,'canEdit',true);
end $$;
revoke all on function public.kw_get_social_monthly_plan(uuid,uuid,date),
 public.kw_save_social_monthly_plan(uuid,uuid,date,integer,integer,jsonb) from public,anon,authenticated;
grant execute on function public.kw_get_social_monthly_plan(uuid,uuid,date),
 public.kw_save_social_monthly_plan(uuid,uuid,date,integer,integer,jsonb) to authenticated;
notify pgrst,'reload schema';
