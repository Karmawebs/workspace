-- Run ONLY against disposable local PostgreSQL. All fixtures roll back.
begin;
insert into auth.users values ('10000000-0000-0000-0000-000000000001','owner@example.invalid');
insert into auth.sessions values ('10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001');
insert into kw_workspaces values ('10000000-0000-0000-0000-000000000003');
insert into kw_workspace_members values ('10000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','owner');
insert into kw_clients values ('10000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000003','Local synthetic fixture',false);
set local role service_role;
do $$
declare d jsonb; doc_id uuid; r jsonb; u uuid:='10000000-0000-0000-0000-000000000001'; sess uuid:='10000000-0000-0000-0000-000000000002'; w uuid:='10000000-0000-0000-0000-000000000003'; rejected boolean;
begin
 rejected:=false;begin perform public.kw_document_action('signature_save',null,jsonb_build_object('workspace_id',w,'name','Local','image','fixture'),u,sess);exception when others then rejected:=true;end;if not rejected then raise exception 'Missing reusable consent accepted';end if;
 rejected:=false;begin perform public.kw_document_action('signature_save',null,jsonb_build_object('workspace_id',w,'name','Local','image','fixture','consent',true),u,gen_random_uuid());exception when others then rejected:=true;end;if not rejected then raise exception 'Invalid session accepted';end if;
 perform public.kw_document_action('settings',null,jsonb_build_object('workspace_id',w,'fields',jsonb_build_object('karma_nif','LOCAL')),u,sess);
 r:=public.kw_document_action('signature_save',null,jsonb_build_object('workspace_id',w,'name','Local','image','fixture','consent',true,'consent_text','Local test authorization'),u,sess);
 if r->'signature'->>'user_id'<>u::text then raise exception 'Wrong signature owner';end if;
 if (select fields->>'karma_nif' from kw_document_settings where workspace_id=w)<>'LOCAL' then raise exception 'Lost settings';end if;
 d:=public.kw_document_action('create',null,jsonb_build_object('workspace_id',w,'client_id','10000000-0000-0000-0000-000000000004','template_key','maintenance','template_version',1,'title','Local profile fixture','fields',jsonb_build_object('karma_representante','Local','cliente_email','client@example.invalid'),'blocks','[]'::jsonb),u,sess);doc_id:=(d->>'id')::uuid;
 perform public.kw_document_action('original',doc_id,'{"revision":1,"path":"original.pdf","hash":"original-hash"}',u,sess);
 d:=public.kw_document_action('link',doc_id,'{"token_hash":"profile-1"}',u,sess);
 if jsonb_array_length(d->'signatures')<>1 or d->>'state'<>'partial' or d->'signatures'->0->>'method'<>'saved_signature' or d->'signatures'->0->>'sha256'<>'original-hash' then raise exception 'Automatic signature missing';end if;
 perform public.kw_document_action('signature_disable',null,jsonb_build_object('workspace_id',w),u,sess);
 d:=public.kw_document_action('link',doc_id,'{"token_hash":"profile-2"}',u,sess);
 if jsonb_array_length(d->'signatures')<>1 then raise exception 'Signature removed or duplicated';end if;
 perform public.kw_document_action('signature_save',null,jsonb_build_object('workspace_id',w,'name','Replacement','image','fixture2','consent',true),u,sess);
 d:=public.kw_document_action('link',doc_id,'{"token_hash":"profile-3"}',u,sess);
 if d->'signatures'->0->>'name'<>'Local' then raise exception 'Existing signature overwritten';end if;
 perform public.kw_document_action('otp',doc_id,'{"token_hash":"profile-3","otp_hash":"otp"}');
 perform public.kw_document_action('verify',doc_id,'{"token_hash":"profile-3","otp_hash":"otp","verification_hash":"v"}');
 d:=public.kw_document_action('sign',doc_id,'{"token_hash":"profile-3","verification_hash":"v","accepted_hash":"original-hash","consent":true,"name":"Client","image":"fixture"}');
 if jsonb_array_length(d->'signatures')<>2 or not exists(select 1 from kw_document_mail where document_id=doc_id and kind='finalize') then raise exception 'Client completion broken';end if;
 -- A mismatched representative must not publish a link or signature.
 d:=public.kw_document_action('create',null,jsonb_build_object('workspace_id',w,'client_id','10000000-0000-0000-0000-000000000004','template_key','maintenance','template_version',1,'title','Mismatch','fields',jsonb_build_object('karma_representante','Other'),'blocks','[]'::jsonb),u,sess);doc_id:=(d->>'id')::uuid;
 perform public.kw_document_action('original',doc_id,'{"revision":1,"path":"other.pdf","hash":"other-hash"}',u,sess);
 rejected:=false;begin perform public.kw_document_action('link',doc_id,'{"token_hash":"mismatch"}',u,sess);exception when others then rejected:=true;end;if not rejected then raise exception 'Wrong representative accepted';end if;
 if exists(select 1 from kw_document_links where document_id=doc_id) then raise exception 'Failed publication not atomic';end if;
 perform public.kw_document_action('signature_disable',null,jsonb_build_object('workspace_id',w),u,sess);
 d:=public.kw_document_action('link',doc_id,'{"token_hash":"disabled"}',u,sess);
 if jsonb_array_length(d->'signatures')<>0 then raise exception 'Disabled signature applied';end if;
 raise notice 'PASS: reusable consent, session, defaults, atomic automatic signing, snapshot, no duplicates, disabling, representative mismatch and client finalization';
end $$;
rollback;
