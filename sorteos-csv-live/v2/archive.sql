alter table public.kw_social_csv_sorteos add column archived_at timestamptz;
grant update(archived_at) on public.kw_social_csv_sorteos to authenticated;
create policy kw_social_csv_admin_archive on public.kw_social_csv_sorteos for update to authenticated using (public.kw_is_workspace_admin(workspace_id)) with check (public.kw_is_workspace_admin(workspace_id));
