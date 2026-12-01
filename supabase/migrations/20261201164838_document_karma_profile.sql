begin;
alter table public.kw_document_settings add column reusable_signature jsonb;
create or replace function public.kw_document_action(p_action text,p_id uuid default null,p_data jsonb default '{}',p_user uuid default null,p_session uuid default null)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare d public.kw_documents; l public.kw_document_links; w uuid; n uuid; role_name text; actor text; actor_email text; sig jsonb; out_data jsonb; saved_sig jsonb;
begin
 if p_user is not null then
  w:=(p_data->>'workspace_id')::uuid;
  if p_id is not null then select workspace_id into w from public.kw_documents where id=p_id; end if;
  actor_email:=kw_private.document_identity(p_user,p_session,w);
  actor:=p_user::text;
 else actor:='client'; end if;
 if p_action in ('settings','signature_save','signature_disable') then
  if p_user is null or p_id is not null then raise exception 'Access denied'; end if;
  insert into public.kw_document_settings(workspace_id) values(w) on conflict do nothing;
  perform 1 from public.kw_document_settings where workspace_id=w for update;
  if p_action='settings' then
   update public.kw_document_settings set fields=p_data->'fields' where workspace_id=w;
  elsif p_action='signature_disable' then
   update public.kw_document_settings set reusable_signature=null where workspace_id=w;
  else
   if p_data->>'consent' is distinct from 'true' or coalesce(length(trim(p_data->>'name')),0) not between 1 and 150 or coalesce(length(p_data->>'image'),0) not between 1 and 150000 then raise exception 'Invalid signature authorization'; end if;
   update public.kw_document_settings set reusable_signature=jsonb_build_object(
    'id',gen_random_uuid(),'name',p_data->>'name','image',p_data->>'image',
    'user_id',p_user,'email',actor_email,'authorized_at',clock_timestamp(),
    'consent_text',p_data->>'consent_text','technical',p_data->'technical'),
    fields=jsonb_set(fields,'{karma_representante}',to_jsonb(p_data->>'name')) where workspace_id=w;
  end if;
  select reusable_signature into saved_sig from public.kw_document_settings where workspace_id=w;
  return jsonb_build_object('signature',saved_sig);
 end if;
 if p_action='create' then
  if p_user is null then raise exception 'Access denied'; end if;
  if not exists(select 1 from public.kw_clients where id=(p_data->>'client_id')::uuid and workspace_id=w and not archived) then raise exception 'Invalid client'; end if;
  if p_data->>'parent_id' is not null then
   select * into d from public.kw_documents where id=(p_data->>'parent_id')::uuid and workspace_id=w for update;
   if d.id is null then raise exception 'Invalid version'; end if;
   update public.kw_document_links set revoked_at=now() where document_id=d.id and revoked_at is null;
   if d.state<>'signed' and jsonb_array_length(d.signatures)<cardinality(d.required_roles) then update public.kw_documents set state='cancelled' where id=d.id; end if;
   perform kw_private.document_event(d.id,'superseded',actor,'{}');
  end if;
  insert into public.kw_documents(workspace_id,client_id,template_key,template_version,title,fields,blocks,parent_id,created_by,required_roles)
  values(w,(p_data->>'client_id')::uuid,p_data->>'template_key',(p_data->>'template_version')::int,p_data->>'title',p_data->'fields',p_data->'blocks',(p_data->>'parent_id')::uuid,p_user,case when p_data ? 'required_roles' then array(select jsonb_array_elements_text(p_data->'required_roles')) else array['client','karma'] end) returning * into d;
  perform kw_private.document_event(d.id,'created',actor,'{}'); return to_jsonb(d);
 end if;
 select * into d from public.kw_documents where id=p_id for update;
 if d.id is null then raise exception 'Document unavailable'; end if;
 if p_user is null and p_action<>'finalize' then
  select * into l from public.kw_document_links where document_id=d.id and token_hash=p_data->>'token_hash' and revoked_at is null and expires_at>now() for update;
  if l.id is null then raise exception 'Link unavailable'; end if;
 end if;
 if d.state in ('pending','partial') and d.expires_at<=now() then
  update public.kw_documents set state='expired' where id=d.id; d.state:='expired';
 end if;
 if p_action='view' then
  perform kw_private.document_event(d.id,'viewed',actor,coalesce(p_data->'technical','{}'));
  return to_jsonb(d);
 elsif p_action='save' then
  if p_user is null or d.state<>'draft' or d.original_path is not null or d.revision is distinct from (p_data->>'revision')::int then raise exception 'Create a new version or reload'; end if;
  update public.kw_documents set fields=p_data->'fields',blocks=p_data->'blocks',title=p_data->>'title',revision=revision+1,updated_at=now() where id=d.id returning * into d;
  perform kw_private.document_event(d.id,'edited',actor,'{}'); return to_jsonb(d);
 elsif p_action='original' then
  if p_user is null or d.state<>'draft' or d.original_path is not null or d.revision is distinct from (p_data->>'revision')::int then raise exception 'Document changed'; end if;
  update public.kw_documents set original_path=p_data->>'path',original_hash=p_data->>'hash',revision=revision+1 where id=d.id returning * into d;
  perform kw_private.document_event(d.id,'generated',actor,jsonb_build_object('sha256',d.original_hash)); return to_jsonb(d);
 elsif p_action='link' then
  if p_user is null or d.state not in ('draft','pending','partial') or d.original_path is null then raise exception 'Document not ready'; end if;
  -- Copy the authorized signature exactly once, on first publication, in the same transaction as the link.
  if d.state='draft' and 'karma'=any(d.required_roles) and not exists(select 1 from jsonb_array_elements(d.signatures) s where s->>'role'='karma') then
   select reusable_signature into saved_sig from public.kw_document_settings where workspace_id=d.workspace_id for update;
   if saved_sig is not null then
    if not exists(select 1 from public.kw_workspace_members where workspace_id=d.workspace_id and user_id=(saved_sig->>'user_id')::uuid and role in ('owner','admin')) then raise exception 'Configura de nuevo la firma de Karma: el firmante ya no tiene permisos'; end if;
    if lower(trim(d.fields->>'karma_representante')) is distinct from lower(trim(saved_sig->>'name')) then raise exception 'El representante del contrato no coincide con la firma guardada de Karma'; end if;
    sig:=saved_sig||jsonb_build_object('role','karma','method','saved_signature','at',clock_timestamp(),
      'sha256',d.original_hash,'consent',true,'applied_by',p_user,'application_technical',p_data->'technical');
    update public.kw_documents set signatures=signatures||jsonb_build_array(sig),revision=revision+1 where id=d.id returning * into d;
    perform kw_private.document_event(d.id,'signed_karma',actor,sig-'image');
   end if;
  end if;
  update public.kw_document_links set revoked_at=now() where document_id=d.id and revoked_at is null;
  update public.kw_document_mail set state='skipped',payload='{}',error_code='link_replaced' where document_id=d.id and kind in ('request','reminder','resend','otp') and state='pending';
  insert into public.kw_document_links(document_id,token_hash,expires_at) values(d.id,p_data->>'token_hash',now()+interval '30 days');
  update public.kw_documents set state=case when jsonb_array_length(signatures)>0 then 'partial' else 'pending' end,expires_at=now()+interval '30 days' where id=d.id returning * into d;
  perform kw_private.document_event(d.id,'link_created',actor,'{}'); return to_jsonb(d);
 elsif p_action='cancel' then
  if p_user is null or d.state='signed' or jsonb_array_length(d.signatures)=cardinality(d.required_roles) then raise exception 'Cannot cancel signed document'; end if;
  update public.kw_documents set state='cancelled' where id=d.id;
  update public.kw_document_links set revoked_at=now() where document_id=d.id;
  perform kw_private.document_event(d.id,'cancelled',actor,'{}'); return '{}';
 elsif p_action='otp' then
  if p_user is not null or d.state not in ('pending','partial') or exists(select 1 from jsonb_array_elements(d.signatures) s where s->>'role'='client') then raise exception 'Signature not available'; end if;
  if l.otp_sent_at>now()-interval '60 seconds' or l.otp_count>=10 then raise exception 'Verification limit reached'; end if;
  update public.kw_document_mail set state='skipped',payload='{}',error_code='code_replaced' where document_id=d.id and kind='otp' and state='pending';
  update public.kw_document_links set otp_hash=p_data->>'otp_hash',otp_expires=now()+interval '10 minutes',otp_attempts=0,otp_sent_at=now(),otp_count=otp_count+1,verified_at=null,verification_hash=null where id=l.id;
  perform kw_private.document_event(d.id,'verification_requested',actor,'{}'); return '{}';
 elsif p_action='verify' then
  if p_user is not null or d.state not in ('pending','partial') then raise exception 'Signature not available'; end if;
  if l.otp_hash is null or l.otp_expires<=now() or l.otp_attempts>=5 then return jsonb_build_object('verified',false); end if;
  update public.kw_document_links set otp_attempts=otp_attempts+1 where id=l.id;
  if l.otp_hash<>p_data->>'otp_hash' then
   perform kw_private.document_event(d.id,'verification_failed',actor,'{}'); return jsonb_build_object('verified',false);
  end if;
  update public.kw_document_links set verified_at=now(),verification_hash=p_data->>'verification_hash',otp_hash=null where id=l.id;
  perform kw_private.document_event(d.id,'email_verified',actor,jsonb_build_object('email',d.fields->>'cliente_email','method','email_otp'));
  return jsonb_build_object('verified',true);
 elsif p_action='sign' then
  role_name:=case when p_user is null then 'client' else 'karma' end;
  if not (role_name=any(d.required_roles)) then raise exception 'Signer not required'; end if;
  if d.state not in ('pending','partial') or d.original_hash is distinct from (p_data->>'accepted_hash') or (p_data->>'consent') is distinct from 'true' then raise exception 'Invalid acceptance'; end if;
  if exists(select 1 from jsonb_array_elements(d.signatures) s where s->>'role'=role_name) then raise exception 'Already signed'; end if;
  if p_user is null and (l.verified_at is null or l.verified_at<now()-interval '20 minutes' or l.verification_hash is distinct from p_data->>'verification_hash') then raise exception 'Email verification required'; end if;
  sig:=jsonb_build_object('role',role_name,'name',p_data->>'name','email',case when p_user is null then d.fields->>'cliente_email' else actor_email end,'method',case when p_user is null then 'email_otp' else 'workspace_session' end,'at',clock_timestamp(),'image',p_data->>'image','sha256',d.original_hash,'consent',true,'consent_text',p_data->>'consent_text','technical',p_data->'technical','user_id',p_user);
  update public.kw_documents set signatures=signatures||jsonb_build_array(sig),state='partial',revision=revision+1 where id=d.id returning * into d;
  if p_user is null then update public.kw_document_links set verification_hash=null where id=l.id; end if;
  perform kw_private.document_event(d.id,'signed_'||role_name,actor,sig-'image');
  insert into public.kw_document_mail(document_id,kind,recipient,payload) values(d.id,'confirmation',sig->>'email',jsonb_build_object('title',d.title));
  if jsonb_array_length(d.signatures)=cardinality(d.required_roles) then
   insert into public.kw_document_mail(document_id,kind,recipient,payload) values(d.id,'finalize','info@karmawebs.com','{}');
  end if;
  return to_jsonb(d);
 elsif p_action='finalize' then
  -- Called only by the service worker after both signatures; no new signer input.
  if d.state='signed' then return to_jsonb(d); end if;
  if jsonb_array_length(d.signatures)<>cardinality(d.required_roles) or d.state<>'partial' then raise exception 'Signatures incomplete'; end if;
  update public.kw_documents set state='signed',signed_path=p_data->>'path',signed_hash=p_data->>'hash',completed_at=now() where id=d.id returning * into d;
  update public.kw_document_links set otp_hash=null,verification_hash=null where document_id=d.id;
  perform kw_private.document_event(d.id,'completed','system',jsonb_build_object('sha256',d.signed_hash));
  insert into public.kw_document_mail(document_id,kind,recipient,payload)
  select d.id,'complete',email,jsonb_build_object('title',d.title) from (select distinct s->>'email' email from jsonb_array_elements(d.signatures) s) emails;
  return to_jsonb(d);
 end if;
 raise exception 'Unsupported action';
end $$;
commit;
