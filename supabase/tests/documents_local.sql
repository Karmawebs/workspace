-- Run ONLY against disposable local PostgreSQL. All fixtures roll back.
begin;
insert into auth.users values ('10000000-0000-0000-0000-000000000001','owner@example.invalid');
insert into auth.sessions values ('10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001');
insert into kw_workspaces values ('10000000-0000-0000-0000-000000000003');
insert into kw_workspace_members values ('10000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','owner');
insert into kw_clients values ('10000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000003','Local synthetic fixture',false);
set local role service_role;
do $$
declare d jsonb; doc_id uuid; result jsonb; u uuid:='10000000-0000-0000-0000-000000000001'; sess uuid:='10000000-0000-0000-0000-000000000002'; rejected boolean; i int;
begin
 d:=public.kw_document_action('create',null,'{"workspace_id":"10000000-0000-0000-0000-000000000003","client_id":"10000000-0000-0000-0000-000000000004","template_key":"maintenance","template_version":1,"title":"Local fixture","fields":{"cliente_email":"client@example.invalid"},"blocks":[]}',u,sess);doc_id:=(d->>'id')::uuid;
 rejected:=false;begin perform public.kw_document_action('save',doc_id,'{"revision":99}',u,sess);exception when others then rejected:=true;end;if not rejected then raise exception 'Concurrency check failed';end if;
 rejected:=false;begin perform public.kw_document_action('view',doc_id,'{}',u,gen_random_uuid());exception when others then rejected:=true;end;if not rejected then raise exception 'Live session check failed';end if;
 perform public.kw_document_action('original',doc_id,'{"revision":1,"path":"original.pdf","hash":"original-hash"}',u,sess);
 rejected:=false;begin update public.kw_documents set fields='{}' where kw_documents.id=doc_id;exception when others then rejected:=true;end;if not rejected then raise exception 'Original not frozen';end if;
 perform public.kw_document_action('link',doc_id,'{"token_hash":"token-1"}',u,sess);
 perform public.kw_document_action('link',doc_id,'{"token_hash":"token-2"}',u,sess);
 rejected:=false;begin perform public.kw_document_action('view',doc_id,'{"token_hash":"token-1"}');exception when others then rejected:=true;end;if not rejected then raise exception 'Old link still valid';end if;
 perform public.kw_document_action('otp',doc_id,'{"token_hash":"token-2","otp_hash":"otp-secret"}');
 for i in 1..5 loop result:=public.kw_document_action('verify',doc_id,'{"token_hash":"token-2","otp_hash":"wrong","verification_hash":"v"}');if (result->>'verified')::boolean then raise exception 'Wrong OTP accepted';end if;end loop;
 result:=public.kw_document_action('verify',doc_id,'{"token_hash":"token-2","otp_hash":"otp-secret","verification_hash":"v"}');if (result->>'verified')::boolean then raise exception 'OTP attempt limit bypassed';end if;
 update public.kw_document_links set otp_sent_at=now()-interval '61 seconds' where document_id=doc_id;
 perform public.kw_document_action('otp',doc_id,'{"token_hash":"token-2","otp_hash":"otp-secret-2"}');
 result:=public.kw_document_action('verify',doc_id,'{"token_hash":"token-2","otp_hash":"otp-secret-2","verification_hash":"v"}');if not (result->>'verified')::boolean then raise exception 'Correct OTP rejected';end if;
 rejected:=false;begin perform public.kw_document_action('sign',doc_id,'{"token_hash":"token-2","verification_hash":"v","accepted_hash":"wrong","consent":true}');exception when others then rejected:=true;end;if not rejected then raise exception 'Document hash not enforced';end if;
 rejected:=false;begin perform public.kw_document_action('sign',doc_id,'{"token_hash":"token-2","verification_hash":"v","consent":true,"name":"Client","image":"fixture"}');exception when others then rejected:=true;end;if not rejected then raise exception 'Missing hash accepted';end if;
 rejected:=false;begin perform public.kw_document_action('sign',doc_id,'{"token_hash":"token-2","verification_hash":"v","accepted_hash":"original-hash","name":"Client","image":"fixture"}');exception when others then rejected:=true;end;if not rejected then raise exception 'Missing consent accepted';end if;
 perform public.kw_document_action('sign',doc_id,'{"token_hash":"token-2","verification_hash":"v","accepted_hash":"original-hash","consent":true,"name":"Client","image":"fixture"}');
 rejected:=false;begin perform public.kw_document_action('sign',doc_id,'{"token_hash":"token-2","verification_hash":"v","accepted_hash":"original-hash","consent":true,"name":"Client","image":"fixture"}');exception when others then rejected:=true;end;if not rejected then raise exception 'Duplicate signature accepted';end if;
 perform public.kw_document_action('sign',doc_id,'{"accepted_hash":"original-hash","consent":true,"name":"Karma","image":"fixture"}',u,sess);
 perform public.kw_document_action('finalize',doc_id,'{"path":"signed.pdf","hash":"signed-hash"}');
 if (select state from public.kw_documents where kw_documents.id=doc_id)<>'signed' then raise exception 'Not completed';end if;
 if (select count(*) from public.kw_document_mail where document_id=doc_id and kind='complete')<>2 then raise exception 'Final delivery not queued';end if;
 perform public.kw_document_action('finalize',doc_id,'{"path":"overwrite.pdf","hash":"changed"}');
 if (select signed_path from public.kw_documents where kw_documents.id=doc_id)<>'signed.pdf' then raise exception 'Signed PDF overwritten';end if;
 rejected:=false;begin update public.kw_documents set title='changed' where kw_documents.id=doc_id;exception when others then rejected:=true;end;if not rejected then raise exception 'Signed document mutable';end if;
 rejected:=false;begin delete from public.kw_document_events where document_id=doc_id;exception when others then rejected:=true;end;if not rejected then raise exception 'Evidence deletable';end if;
 if exists(select 1 from (select previous_hash,lag(hash,1,repeat('0',64)) over(order by id) expected from public.kw_document_events where document_id=doc_id) x where x.previous_hash<>x.expected) then raise exception 'Broken evidence chain';end if;
 raise notice 'PASS: concurrency, live sessions, immutable originals, revocation, OTP attempts, consent hash, duplicate signature, completion, final PDF immutability, evidence chain';
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform 1 from public.kw_documents;raise exception 'ANON_READ_ALLOWED';exception when insufficient_privilege then null;end;
 begin perform public.kw_document_action('view',gen_random_uuid());raise exception 'ANON_RPC_ALLOWED';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role authenticated;
do $$ begin
 begin perform 1 from public.kw_document_links;raise exception 'TOKEN_READ_ALLOWED';exception when insufficient_privilege then null;end;
 begin perform public.kw_document_action('finalize',gen_random_uuid());raise exception 'DIRECT_FINALIZE_ALLOWED';exception when insufficient_privilege then null;end;
end $$;
rollback;
