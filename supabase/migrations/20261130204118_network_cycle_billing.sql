-- Preserve the commercial billing date independently of the cycle identity.
create or replace function public.kw_network_save_renewal(p_workspace uuid,p_id uuid,p_values jsonb,p_revision timestamptz)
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
  values(p_workspace,c.id,next_date,public.kw_network_next_date(r.billing_on,r.months),c.months,c.notice_days,case when total is null then 'review' else 'pending' end,total,snapshot,r.id)
  on conflict do nothing;
 end if;
 return r.id;
end $$;
