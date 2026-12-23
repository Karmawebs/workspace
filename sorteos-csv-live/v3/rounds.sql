alter table public.kw_social_csv_sorteos add column round_no integer;
with ranked as (
 select id,row_number() over(partition by workspace_id,split_part(post_url,'/',5) order by created_at,id)::integer as n 
 from public.kw_social_csv_sorteos
)
update public.kw_social_csv_sorteos d set round_no=ranked.n from ranked where ranked.id=d.id;
alter table public.kw_social_csv_sorteos alter column round_no set not null;
alter table public.kw_social_csv_sorteos add constraint kw_social_csv_round_positive check(round_no>0);
create unique index kw_social_csv_round_unique on public.kw_social_csv_sorteos(workspace_id,(split_part(post_url,'/',5)),round_no);
create function public.kw_social_csv_assign_round() returns trigger
language plpgsql volatile security invoker set search_path='' as $fn$
declare shortcode text; suffix text;
begin
 shortcode:=pg_catalog.split_part(new.post_url,'/',5);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.workspace_id::text||':'||shortcode,0));
 select coalesce(max(d.round_no),0)+1 into new.round_no
 from public.kw_social_csv_sorteos d
 where d.workspace_id=new.workspace_id and pg_catalog.split_part(d.post_url,'/',5)=shortcode;
 suffix:=' · Ronda '||new.round_no;
 new.title:=pg_catalog.left(new.title,120-pg_catalog.char_length(suffix))||suffix;
 return new;
end;
$fn$;
revoke all on function public.kw_social_csv_assign_round() from public,anon,authenticated;
grant execute on function public.kw_social_csv_assign_round() to service_role;
create trigger kw_social_csv_assign_round before insert on public.kw_social_csv_sorteos for each row execute function public.kw_social_csv_assign_round();
drop index public.kw_social_csv_one_random_post;
