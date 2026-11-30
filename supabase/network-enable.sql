-- Enable only the existing Karma workspace after schema/import verification.
insert into public.kw_apps(workspace_id,key,name,enabled)
select id,'network','Network',true from public.kw_workspaces where id='a2f2782b-0d3a-4d3e-8e5b-faadd94b756f'
on conflict(workspace_id,key) do update set enabled=true;
insert into public.kw_app_modules(workspace_id,app_key,module_key,enabled)
select w.id,'network',m,true from public.kw_workspaces w cross join unnest(array['dashboard','renewals','sered','clients','issues','settings']) m
where w.id='a2f2782b-0d3a-4d3e-8e5b-faadd94b756f'
on conflict(workspace_id,app_key,module_key) do nothing;
