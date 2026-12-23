alter table public.kw_social_csv_sorteos add column purged_at timestamptz;
grant update(purged_at) on public.kw_social_csv_sorteos to authenticated;
create function public.kw_social_csv_purge_archive() returns trigger
language plpgsql security invoker set search_path='' as $fn$
begin
 if old.purged_at is not null then
  raise exception 'This archived animation has already been removed';
 end if;
 if new.purged_at is not null then
  if old.archived_at is null or new.archived_at is distinct from old.archived_at then
   raise exception 'Only previously archived animations can be removed';
  end if;
  new.purged_at:=pg_catalog.now();
  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('name',w.value->>'name') order by w.ordinality) into new.winners
  from pg_catalog.jsonb_array_elements(old.winners) with ordinality as w(value,ordinality);
 end if;
 return new;
end;
$fn$;
revoke all on function public.kw_social_csv_purge_archive() from public,anon;
grant execute on function public.kw_social_csv_purge_archive() to authenticated,service_role;
create trigger kw_social_csv_purge_archive before update of archived_at,purged_at on public.kw_social_csv_sorteos for each row execute function public.kw_social_csv_purge_archive();