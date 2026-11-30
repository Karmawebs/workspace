-- Run inside a transaction and ROLLBACK. No Money requests, invoices, jobs or payments.
select set_config('request.jwt.claim.sub','8e4766a9-eebe-4006-ab6d-5b698069f870',true);
set local role authenticated;
do $$
declare w uuid:='a2f2782b-0d3a-4d3e-8e5b-faadd94b756f'; cid uuid; did uuid; r public.kw_network_renewals; rid uuid; n integer;
begin
 insert into public.kw_network_domains(workspace_id,name,cost,cost_verification) values(w,'network-fixture.invalid',7.2,'confirmed') returning id into did;
 cid=public.kw_network_save_contract(w,null,jsonb_build_object('title','Network rollback fixture','money_client_id',gen_random_uuid(),'status','active','months',1,'notice_days',30,'includes_hosting',true,'cycle_on','2027-01-31'),
 jsonb_build_array(jsonb_build_object('kind','package','label','Hosting','quantity',1,'price',100),jsonb_build_object('kind','domain','label','Extra','domain_id',did,'quantity',1,'price',10)));
 select * into strict r from public.kw_network_renewals where contract_id=cid;
 assert r.amount=110 and jsonb_array_length(r.lines)=2,'One contract sums all services';
 perform public.kw_network_save_renewal(w,r.id,jsonb_build_object('billing_on','2027-01-20','amount',r.amount,'months',r.months,'notice_days',30,'status','invoiced','evidence','Synthetic test reference'),r.updated_at);
 select * into strict r from public.kw_network_renewals where id=r.id;
 perform public.kw_network_save_renewal(w,r.id,jsonb_build_object('billing_on',r.billing_on,'amount',r.amount,'months',r.months,'notice_days',30,'status','paid','evidence','Synthetic test receipt'),r.updated_at);
 select count(*) into n from public.kw_network_renewals where contract_id=cid;
 assert n=2,'Paid after invoiced must not duplicate next cycle';
 assert exists(select 1 from public.kw_network_renewals where contract_id=cid and cycle_on='2027-02-28' and billing_on='2027-02-20' and amount=110),'Next cycle keeps commercial billing date and extras';
 assert public.kw_network_next_date('2027-02-28',1)='2027-03-31','End of month remains anchored';
 assert public.kw_network_next_date('2027-02-28',12)='2028-02-29','Leap year';
 assert public.kw_network_next_date('2027-02-28',0) is null,'One-off has no next cycle';
 begin update public.kw_network_renewals set amount=999 where id=r.id; raise exception 'FAILED: altered issued snapshot';exception when raise_exception then if sqlerrm='FAILED: altered issued snapshot' then raise; end if;end;
 select * into r from public.kw_network_renewals where contract_id=cid and status='pending';
 begin perform public.kw_network_save_renewal(w,r.id,jsonb_build_object('billing_on',r.billing_on,'amount',r.amount,'months',r.months,'notice_days',30,'status','paid','evidence',''),r.updated_at);raise exception 'FAILED: missing evidence';exception when check_violation then null;end;
 begin perform public.kw_network_save_renewal(w,r.id,'{}','2000-01-01');raise exception 'FAILED: stale revision';exception when raise_exception then if sqlerrm='FAILED: stale revision' then raise;end if;end;
 perform public.kw_network_import_csv(w,'fixture-import','test.csv',jsonb_build_array(jsonb_build_object('name','network-fixture.invalid','status','Activo','registered_on','2026-01-01','expires_on','2027-01-01','auto_renew',true,'source_rows',jsonb_build_array(jsonb_build_object('row',2)),'cost',999,'money_client_id',gen_random_uuid())));
 assert (select cost=7.2 from public.kw_network_domains where id=did),'CSV cannot overwrite cost';
 assert (select sum(price*quantity)=110 from public.kw_network_services where contract_id=cid),'CSV preserves commercial lines';
 n=public.kw_network_import_csv(w,'fixture-import','test.csv',jsonb_build_array(jsonb_build_object('name','network-fixture.invalid')));
 assert n=0,'CSV import is idempotent';
 begin insert into public.kw_network_services(workspace_id,contract_id,domain_id,kind,label,price) values(w,cid,did,'domain','Duplicado',10);raise exception 'FAILED: duplicate domain';exception when unique_violation then null;end;
 begin insert into public.kw_network_issues(workspace_id,title,status) values(w,'No resolution','resolved');raise exception 'FAILED: resolution required';exception when check_violation then null;end;
 begin insert into public.kw_network_money_links(workspace_id,renewal_id,money_invoice_id,snapshot) values(w,r.id,gen_random_uuid(),'{}');raise exception 'FAILED: client forged Money link';exception when insufficient_privilege then null;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
set local role authenticated;
do $$begin
 assert (select count(*)=0 from public.kw_network_contracts),'Nonmember contracts hidden';
 assert (select count(*)=0 from public.kw_network_domains),'Nonmember inventory hidden';
 begin insert into public.kw_network_domains(workspace_id,name) values('a2f2782b-0d3a-4d3e-8e5b-faadd94b756f','forbidden.invalid');raise exception 'FAILED: nonmember write';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role anon;
do $$begin
 begin perform count(*) from public.kw_network_domains;raise exception 'FAILED: anonymous read';exception when insufficient_privilege then null;end;
end $$;
reset role;
