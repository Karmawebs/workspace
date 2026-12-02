begin;
create table kw_private.crm_backup_20261202 as select * from public.kw_clients;
revoke all on kw_private.crm_backup_20261202 from public,anon,authenticated,service_role;
alter table public.kw_clients add column legal_name text,
 add column crm_revision bigint not null default 0,
 add column crm_conflicts jsonb not null default '[]',
 add column crm_incomplete boolean not null default true;
create unique index kw_clients_master_identity on public.kw_clients(workspace_id,legacy_client_id);
-- Keep existing membership SELECT policy, remove independent client writes.
revoke insert,update,delete on public.kw_clients from anon,authenticated;
create function public.karma_crm_project(p_workspace uuid,p_clients jsonb) returns integer
language plpgsql set search_path='' as $$
declare c jsonb; n integer=0;
begin
 if p_workspace<>'a2f2782b-0d3a-4d3e-8e5b-faadd94b756f'::uuid or jsonb_typeof(p_clients)<>'array' then raise exception 'Invalid projection'; end if;
 perform pg_advisory_xact_lock(72621002);
 for c in select value from jsonb_array_elements(p_clients) loop
  insert into public.kw_clients(workspace_id,legacy_client_id,client_code,name,company,legal_name,invoice_name,tax_id,contact_name,phone,email,address,website,notes,archived,crm_revision,crm_conflicts,crm_incomplete)
  values(p_workspace,(c->>'id')::uuid,(c->>'client_code')::bigint,c->>'name',c->>'company',c->>'legal_name',c->>'invoice_name',c->>'tax_id',c->>'contact_name',c->>'phone',c->>'email',c->>'address',c->>'website',c->>'notes',c->>'deleted_at' is not null,(c->>'crm_revision')::bigint,c->'crm_conflicts',(c->>'crm_incomplete')::boolean)
  on conflict(workspace_id,legacy_client_id) do update set
   client_code=excluded.client_code,name=excluded.name,company=excluded.company,legal_name=excluded.legal_name,invoice_name=excluded.invoice_name,
   tax_id=excluded.tax_id,contact_name=excluded.contact_name,phone=excluded.phone,email=excluded.email,address=excluded.address,
   website=excluded.website,notes=excluded.notes,archived=excluded.archived,crm_revision=excluded.crm_revision,
   crm_conflicts=excluded.crm_conflicts,crm_incomplete=excluded.crm_incomplete,updated_at=now()
  where kw_clients.crm_revision<excluded.crm_revision;
  n=n+1;
 end loop;
 return n;
end $$;
revoke all on function public.karma_crm_project(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.karma_crm_project(uuid,jsonb) to service_role;
-- Persistent retry: each run reconciles all master versions. No destructive replacement.
do $$ begin
 perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'karma_crm_sync_token','CRM scheduler authentication');
end $$;
create function public.karma_crm_sync_authorized(p_token text) returns boolean
language sql stable security definer set search_path='' as $$
 select p_token is not null and length(p_token)=64 and exists(select 1 from vault.decrypted_secrets where name='karma_crm_sync_token' and decrypted_secret=p_token);
$$;
revoke all on function public.karma_crm_sync_authorized(text) from public,anon,authenticated;
grant execute on function public.karma_crm_sync_authorized(text) to service_role;
select cron.schedule('karma-crm-sync','* * * * *',$job$
 select net.http_post(url:='https://wrkoskqfjuefgrwhymqu.supabase.co/functions/v1/crm',
 headers:=jsonb_build_object('Content-Type','application/json','x-crm-sync-token',(select decrypted_secret from vault.decrypted_secrets where name='karma_crm_sync_token')),
 body:='{"action":"sync"}'::jsonb,timeout_milliseconds:=30000);
$job$);
commit;
