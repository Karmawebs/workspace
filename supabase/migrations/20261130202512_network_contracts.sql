-- Network owns commercial contracts, never Money's invoices or payments.
alter table public.kw_apps drop constraint kw_apps_key_check;
alter table public.kw_apps add constraint kw_apps_key_check check (key in ('work','social','care','karma','network'));
alter table public.kw_app_modules drop constraint kw_app_modules_app_key_check;
alter table public.kw_app_modules add constraint kw_app_modules_app_key_check check (app_key in ('work','social','care','karma','network'));

create table public.kw_network_packages (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.kw_workspaces,
 name text not null, price numeric(12,2) check(price>=0), months integer not null default 12 check(months in (0,1,3,6,12,24)),
 unique(workspace_id,id), unique(workspace_id,name)
);
create table public.kw_network_settings (
 workspace_id uuid primary key references public.kw_workspaces,
 notice_days integer not null default 30 check(notice_days between 0 and 365),
 es_price numeric(12,2) default 10 check(es_price>=0), com_price numeric(12,2) default 10 check(com_price>=0),
 email_price numeric(12,2) check(email_price>=0), other_price numeric(12,2) check(other_price>=0)
);
create table public.kw_network_hosts (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.kw_workspaces,
 source_key text, name text not null, plan text not null default '', category text not null default '',
 status text not null default 'Activo', cost numeric(12,2) check(cost>=0), months integer not null default 12 check(months in(1,3,6,12,24)),
 expires_on date, payment_on date, verification text not null default 'review' check(verification in ('confirmed','historical','review')),
 notes text not null default '', updated_at timestamptz not null default now(),
 unique(workspace_id,id), unique(workspace_id,source_key)
);
create table public.kw_network_domains (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.kw_workspaces,
 name text not null check(name=lower(trim(name)) and name ~ '^([a-z0-9-]+\.)+[a-z0-9-]+$'),
 provider text not null default 'Sered', status text not null default 'Sin confirmar', auto_renew boolean,
 registered_on date, expires_on date, cost numeric(12,2) check(cost>=0),
 cost_verification text not null default 'review' check(cost_verification in ('confirmed','historical','review')),
 host_id uuid, classification text not null default 'Sin clasificar', source_rows jsonb not null default '[]',
 last_import_at timestamptz, updated_at timestamptz not null default now(),
 unique(workspace_id,id), unique(workspace_id,name),
 foreign key(workspace_id,host_id) references public.kw_network_hosts(workspace_id,id)
);
create table public.kw_network_contracts (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.kw_workspaces,
 source_key text, title text not null check(length(trim(title))>0), money_client_id uuid,
 package_id uuid, host_id uuid, includes_hosting boolean not null default true,
 status text not null default 'review' check(status in ('active','review','cancelled','included')),
 months integer not null default 12 check(months in (0,1,3,6,12,24)),
 notice_days integer not null default 30 check(notice_days between 0 and 365),
 notes text not null default '', updated_at timestamptz not null default now(),
 unique(workspace_id,id), unique(workspace_id,source_key),
 foreign key(workspace_id,package_id) references public.kw_network_packages(workspace_id,id),
 foreign key(workspace_id,host_id) references public.kw_network_hosts(workspace_id,id)
);
create table public.kw_network_services (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, contract_id uuid not null,
 domain_id uuid, kind text not null check(kind in ('package','domain','email','other')),
 label text not null, quantity integer not null default 1 check(quantity between 1 and 100000),
 price numeric(12,2) check(price>=0),
 foreign key(workspace_id,contract_id) references public.kw_network_contracts(workspace_id,id),
 foreign key(workspace_id,domain_id) references public.kw_network_domains(workspace_id,id),
 unique(workspace_id,domain_id), check(domain_id is null or quantity=1)
);
create unique index kw_network_one_package on public.kw_network_services(contract_id) where kind='package';
create table public.kw_network_renewals (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, contract_id uuid not null,
 cycle_on date not null, billing_on date not null, months integer not null check(months in(0,1,3,6,12,24)),
 notice_days integer not null default 30 check(notice_days between 0 and 365),
 status text not null default 'review' check(status in('historical','review','pending','notified','invoiced','paid','cancelled','included')),
 amount numeric(12,2) check(amount>=0), lines jsonb not null default '[]',
 evidence text not null default '', source_key text, source_data jsonb, generated_from uuid,
 updated_at timestamptz not null default now(),
 unique(workspace_id,id), unique(contract_id,cycle_on), unique(workspace_id,source_key), unique(generated_from),
 foreign key(workspace_id,contract_id) references public.kw_network_contracts(workspace_id,id),
 foreign key(workspace_id,generated_from) references public.kw_network_renewals(workspace_id,id),
 check(status not in ('invoiced','paid') or (amount is not null and length(trim(evidence))>0))
);
create table public.kw_network_issues (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.kw_workspaces,
 source_key text, domain_id uuid, contract_id uuid, title text not null, description text not null default '',
 priority text not null default 'normal' check(priority in('critical','high','normal','low')),
 status text not null default 'open' check(status in('open','review','resolved','dismissed')),
 due_on date, resolution text not null default '', updated_at timestamptz not null default now(),
 unique(workspace_id,source_key),
 foreign key(workspace_id,domain_id) references public.kw_network_domains(workspace_id,id),
 foreign key(workspace_id,contract_id) references public.kw_network_contracts(workspace_id,id),
 check(status not in('resolved','dismissed') or length(trim(resolution))>0)
);
create table public.kw_network_imports (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.kw_workspaces,
 digest text not null, filename text not null, source jsonb not null, created_at timestamptz not null default now(),
 unique(workspace_id,digest)
);
create table public.kw_network_money_links (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, renewal_id uuid not null,
 money_invoice_id uuid not null, verified_at timestamptz not null default now(), snapshot jsonb not null,
 unique(renewal_id), unique(money_invoice_id),
 foreign key(workspace_id,renewal_id) references public.kw_network_renewals(workspace_id,id)
);

-- Financial information is restricted to Workspace administrators, including portal denial.
do $$ declare t text; begin
 foreach t in array array['packages','settings','hosts','domains','contracts','services','renewals','issues','imports','money_links'] loop
  execute format('alter table public.kw_network_%I enable row level security',t);
  execute format('revoke all on public.kw_network_%I from anon, authenticated',t);
  execute format('grant select on public.kw_network_%I to authenticated',t);
  execute format('grant all on public.kw_network_%I to service_role',t);
  execute format('create policy network_admin on public.kw_network_%I for all to authenticated using (public.kw_is_workspace_admin(workspace_id)) with check (public.kw_is_workspace_admin(workspace_id))',t);
 end loop;
end $$;
grant insert,update on public.kw_network_packages,public.kw_network_settings,public.kw_network_hosts,public.kw_network_domains,public.kw_network_contracts,public.kw_network_issues to authenticated;
grant insert,update,delete on public.kw_network_services to authenticated;
grant insert,update on public.kw_network_renewals to authenticated;
grant insert on public.kw_network_imports to authenticated;

create function public.kw_network_touch() returns trigger language plpgsql security invoker set search_path='' as $$
begin new.updated_at=clock_timestamp(); return new; end $$;
do $$ declare t text; begin
 foreach t in array array['hosts','domains','contracts','renewals','issues'] loop
  execute format('create trigger network_touch before update on public.kw_network_%I for each row execute function public.kw_network_touch()',t);
 end loop;
end $$;

-- Immutable financial snapshot; invoiced -> paid requires a receipt/reference but preserves amounts.
create function public.kw_network_guard_renewal() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.status in ('invoiced','paid','historical') and
 (new.contract_id,new.workspace_id,new.cycle_on,new.billing_on,new.amount,new.lines,new.months,new.source_data)
 is distinct from (old.contract_id,old.workspace_id,old.cycle_on,old.billing_on,old.amount,old.lines,old.months,old.source_data)
 then raise exception 'El histórico no se puede modificar. Cree un nuevo ciclo.'; end if;
 if old.status in ('invoiced','paid','historical') and new.status<>old.status and not(old.status='invoiced' and new.status='paid')
 then raise exception 'Transición de histórico no permitida'; end if;
 return new;
end $$;
create trigger network_guard before update on public.kw_network_renewals for each row execute function public.kw_network_guard_renewal();

create function public.kw_network_next_date(p_date date,p_months integer) returns date language sql immutable security invoker set search_path='' as $$
 select case when p_months<=0 then null when p_date=(date_trunc('month',p_date)+interval '1 month - 1 day')::date
 then (date_trunc('month',p_date)+make_interval(months=>p_months+1)-interval '1 day')::date
 else (p_date+make_interval(months=>p_months))::date end
$$;

-- The row lock serializes retries and paid-after-invoiced; the unique keys also protect concurrent calls.
create function public.kw_network_save_renewal(p_workspace uuid,p_id uuid,p_values jsonb,p_revision timestamptz)
returns uuid language plpgsql security invoker set search_path='' as $$
declare r public.kw_network_renewals; c public.kw_network_contracts; next_date date; total numeric; snapshot jsonb;
begin
 select * into strict r from public.kw_network_renewals where id=p_id and workspace_id=p_workspace for update;
 if r.updated_at<>p_revision then raise exception 'El registro cambió. Recargue antes de guardar.'; end if;
 update public.kw_network_renewals set billing_on=(p_values->>'billing_on')::date,
 amount=(p_values->>'amount')::numeric, status=p_values->>'status', evidence=coalesce(p_values->>'evidence',''),
 months=(p_values->>'months')::integer, notice_days=(p_values->>'notice_days')::integer
 where id=r.id returning * into r;
 select * into strict c from public.kw_network_contracts where id=r.contract_id and workspace_id=p_workspace for update;
 if r.status in ('invoiced','paid') and c.status='active' and r.months>0 then
  if c.money_client_id is null then raise exception 'Vincule el cliente de Money antes de facturar.'; end if;
  next_date=public.kw_network_next_date(r.cycle_on,r.months);
  select case when count(*)=0 or count(price)<>count(*) then null else sum(quantity*price) end,
    coalesce(jsonb_agg(jsonb_build_object('label',label,'kind',kind,'quantity',quantity,'price',price) order by kind,label),'[]')
    into total,snapshot from public.kw_network_services where contract_id=c.id;
  insert into public.kw_network_renewals(workspace_id,contract_id,cycle_on,billing_on,months,notice_days,status,amount,lines,generated_from)
  values(p_workspace,c.id,next_date,next_date,c.months,c.notice_days,case when total is null then 'review' else 'pending' end,total,snapshot,r.id)
  on conflict do nothing;
 end if;
 return r.id;
end $$;

-- Atomic editing of a contract and its lines, without rewriting issued/historical cycles.
create function public.kw_network_save_contract(p_workspace uuid,p_id uuid,p_values jsonb,p_lines jsonb,p_revision timestamptz default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare cid uuid; c public.kw_network_contracts; l jsonb; total numeric; cycle date;
begin
 if not public.kw_is_workspace_admin(p_workspace) then raise exception 'Acceso denegado'; end if;
 if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 then raise exception 'Añada al menos un servicio'; end if;
 if p_id is not null then
  select * into strict c from public.kw_network_contracts where id=p_id and workspace_id=p_workspace for update;
  if c.updated_at is distinct from p_revision then raise exception 'El contrato cambió. Recargue.'; end if;
  cid=c.id;
 else cid=gen_random_uuid(); end if;
 insert into public.kw_network_contracts(id,workspace_id,title,money_client_id,package_id,host_id,includes_hosting,status,months,notice_days,notes)
 values(cid,p_workspace,p_values->>'title',nullif(p_values->>'money_client_id','')::uuid,nullif(p_values->>'package_id','')::uuid,
 nullif(p_values->>'host_id','')::uuid,(p_values->>'includes_hosting')::boolean,p_values->>'status',
 (p_values->>'months')::integer,(p_values->>'notice_days')::integer,coalesce(p_values->>'notes',''))
 on conflict(id) do update set title=excluded.title,money_client_id=excluded.money_client_id,package_id=excluded.package_id,
 host_id=excluded.host_id,includes_hosting=excluded.includes_hosting,status=excluded.status,months=excluded.months,notice_days=excluded.notice_days,notes=excluded.notes;
 delete from public.kw_network_services where contract_id=cid and workspace_id=p_workspace;
 for l in select * from jsonb_array_elements(p_lines) loop
  insert into public.kw_network_services(workspace_id,contract_id,domain_id,kind,label,quantity,price)
  values(p_workspace,cid,nullif(l->>'domain_id','')::uuid,l->>'kind',l->>'label',(l->>'quantity')::integer,(l->>'price')::numeric);
 end loop;
 cycle=nullif(p_values->>'cycle_on','')::date;
 if cycle is not null then
  select case when count(price)<>count(*) then null else sum(quantity*price) end into total from public.kw_network_services where contract_id=cid;
  insert into public.kw_network_renewals(workspace_id,contract_id,cycle_on,billing_on,months,notice_days,status,amount,lines)
  values(p_workspace,cid,cycle,cycle,(p_values->>'months')::integer,(p_values->>'notice_days')::integer,
  case when total is null or p_values->>'status'<>'active' then 'review' else 'pending' end,total,p_lines)
  on conflict(contract_id,cycle_on) do nothing;
 end if;
 return cid;
end $$;

-- Strict technical allowlist: provider imports cannot touch contracts, fees, client IDs or billing dates.
create function public.kw_network_import_csv(p_workspace uuid,p_digest text,p_filename text,p_rows jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare x jsonb; did uuid; n integer:=0;
begin
 if not public.kw_is_workspace_admin(p_workspace) then raise exception 'Acceso denegado'; end if;
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows) not between 1 and 10000 then raise exception 'CSV vacío o demasiado grande'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
 if exists(select 1 from public.kw_network_imports where workspace_id=p_workspace and digest=p_digest) then return 0; end if;
 insert into public.kw_network_imports(workspace_id,digest,filename,source) values(p_workspace,p_digest,p_filename,p_rows);
 for x in select * from jsonb_array_elements(p_rows) loop
  insert into public.kw_network_domains(workspace_id,name,status,auto_renew,registered_on,expires_on,source_rows,last_import_at)
  values(p_workspace,x->>'name',x->>'status',(x->>'auto_renew')::boolean,(x->>'registered_on')::date,(x->>'expires_on')::date,x->'source_rows',now())
  on conflict(workspace_id,name) do update set status=excluded.status,auto_renew=excluded.auto_renew,
   registered_on=excluded.registered_on,expires_on=excluded.expires_on,source_rows=excluded.source_rows,last_import_at=excluded.last_import_at
  returning id into did;
  if jsonb_array_length(x->'source_rows')>1 or x->>'status'<>'Activo' or (x->>'auto_renew')::boolean is not true
    or (x->>'expires_on')::date<(x->>'registered_on')::date then
   insert into public.kw_network_issues(workspace_id,source_key,domain_id,title,description,priority)
   values(p_workspace,'csv:'||(x->>'name'),did,'Revisar datos de Sered · '||(x->>'name'),
    'Estado: '||(x->>'status')||'. Revisar fechas, autorrenovación y filas originales.','high')
   on conflict(workspace_id,source_key) do update set status='open',description=excluded.description;
  end if;
  n=n+1;
 end loop;
 insert into public.kw_network_issues(workspace_id,source_key,domain_id,title,description)
 select p_workspace,'missing:'||d.name,d.id,'Ausente del último CSV · '||d.name,'No se ha eliminado el registro. Compruebe si la exportación estaba completa.'
 from public.kw_network_domains d where d.workspace_id=p_workspace and d.last_import_at is not null
 and not exists(select 1 from jsonb_array_elements(p_rows) as imported(value) where imported.value->>'name'=d.name)
 on conflict(workspace_id,source_key) do update set status='open';
 return n;
end $$;

do $$ declare f record; begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'kw_network_%' loop
  execute format('revoke execute on function %s from public,anon',f.signature);
  execute format('grant execute on function %s to authenticated,service_role',f.signature);
 end loop;
end $$;
create index on public.kw_network_domains(workspace_id,expires_on);
create index on public.kw_network_hosts(workspace_id,expires_on);
create index on public.kw_network_contracts(workspace_id,money_client_id);
create index on public.kw_network_services(workspace_id,contract_id);
create index on public.kw_network_renewals(workspace_id,billing_on);
create index on public.kw_network_issues(workspace_id,status);

create function public.kw_network_link_money(p_user uuid,p_workspace uuid,p_renewal uuid,p_invoice uuid,p_client uuid,p_amount numeric,p_snapshot jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.kw_network_renewals; c public.kw_network_contracts;
begin
 if not exists(select 1 from public.kw_workspace_members where user_id=p_user and workspace_id=p_workspace and role in ('owner','admin')) then raise exception 'Acceso denegado'; end if;
 select * into strict r from public.kw_network_renewals where id=p_renewal and workspace_id=p_workspace for update;
 select * into strict c from public.kw_network_contracts where id=r.contract_id and workspace_id=p_workspace for update;
 if c.money_client_id is distinct from p_client or r.amount is distinct from p_amount then raise exception 'La renovación cambió. Vuelva a verificar la factura.'; end if;
 if exists(select 1 from public.kw_network_money_links where renewal_id=p_renewal and money_invoice_id=p_invoice) then return; end if;
 insert into public.kw_network_money_links(workspace_id,renewal_id,money_invoice_id,snapshot) values(p_workspace,p_renewal,p_invoice,p_snapshot);
end $$;
revoke all on function public.kw_network_link_money(uuid,uuid,uuid,uuid,uuid,numeric,jsonb) from public,anon,authenticated;
grant execute on function public.kw_network_link_money(uuid,uuid,uuid,uuid,uuid,numeric,jsonb) to service_role;
