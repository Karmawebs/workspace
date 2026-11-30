-- Target: Money vjsmsekbsjngdtuxfbmu ONLY. No changes to tables, grants or existing RLS.
-- Narrow service-only read bridge preserves Money's existing denial of direct service_role SELECT.
create function private.network_money_read(p_client uuid,p_invoice uuid,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if p_offset<0 then raise exception 'Invalid offset'; end if;
 if p_invoice is not null then
  select jsonb_build_object('invoice_id',i.id,'version',i.current_version,'status',i.status,'client_id',v.snapshot->'client'->>'id','base',v.snapshot->'totals'->'base') into result
  from public.invoices i join public.invoice_versions v on v.invoice_id=i.id and v.version_number=i.current_version
  where i.id=p_invoice and i.deleted_at is null;
  return jsonb_build_object('invoice',result);
 end if;
 select coalesce(jsonb_agg(t),'[]') into result from (
  select c.id,c.name,c.website,c.email from public.clients c where c.deleted_at is null and (p_client is null or c.id=p_client)
  order by c.id limit 1000 offset p_offset
 ) t;
 return jsonb_build_object('clients',result);
end $$;
revoke all on function private.network_money_read(uuid,uuid,integer) from public,anon,authenticated;
grant usage on schema private to service_role;
grant execute on function private.network_money_read(uuid,uuid,integer) to service_role;
create function public.kw_network_money_read(p_client uuid default null,p_invoice uuid default null,p_offset integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
 select private.network_money_read(p_client,p_invoice,p_offset)
$$;
revoke all on function public.kw_network_money_read(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.kw_network_money_read(uuid,uuid,integer) to service_role;
