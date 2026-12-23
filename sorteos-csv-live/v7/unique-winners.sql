create function public.kw_social_csv_previous_winners(p_workspace uuid,p_shortcode text)
returns table(username text) language sql stable security invoker set search_path='' as $fn$
 select distinct lower(w.value->>'name') as username
 from public.kw_social_csv_sorteos d cross join lateral pg_catalog.jsonb_array_elements(d.winners) as w(value)
 where d.workspace_id=p_workspace and pg_catalog.split_part(d.post_url,'/',5)=p_shortcode and w.value->>'name' is not null;
$fn$;
revoke all on function public.kw_social_csv_previous_winners(uuid,text) from public,anon,authenticated;
grant execute on function public.kw_social_csv_previous_winners(uuid,text) to service_role;
create or replace function public.kw_social_csv_assign_round() returns trigger
language plpgsql volatile security invoker set search_path='' as $fn$
declare shortcode text; suffix text;
begin
 shortcode:=pg_catalog.split_part(new.post_url,'/',5);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.workspace_id::text||':'||shortcode,0));
 if exists(
 select 1 from public.kw_social_csv_sorteos d
 cross join lateral pg_catalog.jsonb_array_elements(d.winners) as prev(value)
 cross join lateral pg_catalog.jsonb_array_elements(new.winners) as candidate(value)
 where d.workspace_id=new.workspace_id and pg_catalog.split_part(d.post_url,'/',5)=shortcode
 and pg_catalog.lower(prev.value->>'name')=pg_catalog.lower(candidate.value->>'name')
 ) then
 raise exception using errcode='23505',message='A previous winner cannot win another round of this publication';
 end if;
 select coalesce(max(d.round_no),0)+1 into new.round_no
 from public.kw_social_csv_sorteos d
 where d.workspace_id=new.workspace_id and pg_catalog.split_part(d.post_url,'/',5)=shortcode;
 suffix:=' · Ronda '||new.round_no;
 new.title:=pg_catalog.left(new.title,120-pg_catalog.char_length(suffix))||suffix;
 return new;
end;
$fn$;