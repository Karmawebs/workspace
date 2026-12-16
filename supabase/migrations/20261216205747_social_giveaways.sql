-- Isolated internal giveaway history. Existing publishing credentials and jobs are unchanged.
create table public.kw_social_giveaways (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.kw_workspaces(id) on delete cascade,
  project_id uuid not null references public.kw_projects(id) on delete cascade,
  connection_id uuid not null references public.kw_social_platform_connections(id),
  post_id uuid not null references public.kw_content_items(id),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  status text not null default 'pending' check(status in ('pending','complete')),
  order_snapshot jsonb not null
    check(jsonb_typeof(order_snapshot) = 'object'
      and octet_length(order_snapshot::text)<=1000000
      and (order_snapshot#>>'{data,manualTest}') is not distinct from 'false'
      and coalesce(order_snapshot->>'source','') in ('manual','instagram')
      and coalesce(jsonb_typeof(order_snapshot->'queue'),'')='array'
      and jsonb_array_length(order_snapshot->'queue') between 1 and 6500),
  result jsonb,
  cover text,
  unique (connection_id, post_id),
  check (cover is null or (octet_length(cover)<=1300000 and cover ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$')),
  check ((status='pending' and result is null and cover is null)
      or (status='complete' and result is not null and cover is not null
        and (result->>'manualTest') is not distinct from 'false' and coalesce(jsonb_typeof(result->'winners'),'')='array'
        and jsonb_array_length(result->'winners') between 1 and 6
        and octet_length(result::text)<=8000000
        and result->'title'=order_snapshot#>'{data,title}'
        and result->'url'=order_snapshot#>'{data,url}'
        and result->'account'=order_snapshot#>'{data,account}'
        and result->'count'=order_snapshot#>'{data,count}'
        and jsonb_array_length(result->'winners')=(order_snapshot->>'target')::integer))
);
alter table public.kw_social_giveaways enable row level security;
revoke all on public.kw_social_giveaways from anon, authenticated, public;
grant select on public.kw_social_giveaways to authenticated;
grant insert (workspace_id,project_id,connection_id,post_id,created_by,order_snapshot) on public.kw_social_giveaways to authenticated;
grant update (status,result,cover) on public.kw_social_giveaways to authenticated;
create index kw_social_giveaways_workspace_recent on public.kw_social_giveaways (workspace_id,created_at desc);
create policy social_giveaways_read on public.kw_social_giveaways for select to authenticated
using (public.kw_is_workspace_admin(workspace_id));
create policy social_giveaways_insert on public.kw_social_giveaways for insert to authenticated with check (
  public.kw_is_workspace_admin(workspace_id) and created_by=(select auth.uid())
  and exists (
    select 1 from public.kw_social_platform_connections a join public.kw_content_items p
      on p.project_id=a.project_id and p.workspace_id=a.workspace_id
      and p.metadata#>>'{instagram,account_id}'=a.external_account_id
    where a.id=connection_id and a.platform='instagram' and a.status='connected'
    and (a.expires_at is null or a.expires_at>now())
    and (order_snapshot->>'source'='manual' or a.authorized_scopes @> array['instagram_manage_comments'])
    and a.project_id=kw_social_giveaways.project_id and a.workspace_id=kw_social_giveaways.workspace_id
    and p.id=post_id and p.metadata#>>'{instagram,permalink}'=order_snapshot#>>'{data,url}'
  )
);
create policy social_giveaways_finish on public.kw_social_giveaways for update to authenticated
using (public.kw_is_workspace_admin(workspace_id) and status='pending')
with check (public.kw_is_workspace_admin(workspace_id) and status='complete');
create function kw_private.validate_giveaway_winners() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.status<>'complete' then return new; end if;
  if exists (
    select 1 from pg_catalog.jsonb_array_elements(new.result->'winners') w
    where not exists (
      select 1 from pg_catalog.jsonb_array_elements(old.order_snapshot->'queue') q
      where q->'ticket'=w->'ticket' and q->'name'=w->'name'
    )
  ) or (select count(distinct w->>'name') from pg_catalog.jsonb_array_elements(new.result->'winners') w)
      <> pg_catalog.jsonb_array_length(new.result->'winners') then
    raise exception 'Resultado ajeno al orden guardado';
  end if;
  return new;
end $$;
create trigger validate_giveaway_winners before update on public.kw_social_giveaways
for each row execute function kw_private.validate_giveaway_winners();
