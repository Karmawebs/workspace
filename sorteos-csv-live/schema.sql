-- Isolated CSV giveaway history. Existing publication, customer portal and Meta grants are unaffected.
create table public.kw_social_csv_sorteos (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.kw_workspaces(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 post_url text not null check(length(post_url)<=200),
 title text not null check(length(title) between 1 and 120),
 mode text not null check(mode in ('random','manual')),
 source_hash text not null check(source_hash ~ '^[0-9a-f]{64}$'),
 comment_count int not null check(comment_count between 1 and 6500),
 participant_count int not null check(participant_count between 1 and 6500),
 ticket_count int not null check(ticket_count between 1 and 6500),
 rules jsonb not null,
 winners jsonb not null check(jsonb_typeof(winners)='array' and jsonb_array_length(winners) between 1 and 10 and octet_length(winners::text)<4000000),
 request_id uuid not null,
 unique(workspace_id,request_id)
);
create unique index kw_social_csv_one_random_post on public.kw_social_csv_sorteos(workspace_id,(split_part(post_url,'/',5))) where mode='random';
create index kw_social_csv_sorteos_recent on public.kw_social_csv_sorteos(workspace_id,created_at desc);
alter table public.kw_social_csv_sorteos enable row level security;
revoke all on public.kw_social_csv_sorteos from public,anon,authenticated;
grant select on public.kw_social_csv_sorteos to authenticated;
grant select,insert on public.kw_social_csv_sorteos to service_role;
create policy kw_social_csv_admin_read on public.kw_social_csv_sorteos for select to authenticated using(public.kw_is_workspace_admin(workspace_id));
