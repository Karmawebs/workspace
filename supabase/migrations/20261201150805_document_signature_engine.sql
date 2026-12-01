begin;
create table public.kw_documents (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.kw_workspaces(id),
 client_id uuid not null references public.kw_clients(id), template_key text not null, template_version integer not null,
 title text not null, fields jsonb not null, blocks jsonb not null, parent_id uuid references public.kw_documents(id),
 state text not null default 'draft' check(state in ('draft','pending','partial','signed','expired','cancelled')),
 revision integer not null default 1, original_path text, original_hash text, signed_path text, signed_hash text,
 signatures jsonb not null default '[]', created_at timestamptz not null default now(), completed_at timestamptz,
 expires_at timestamptz, created_by uuid not null references auth.users(id), updated_at timestamptz not null default now(),
 check ((signed_path is null)=(signed_hash is null)), check (state<>'signed' or (signed_path is not null and completed_at is not null))
);
create index kw_documents_workspace on public.kw_documents(workspace_id,created_at desc);
create table public.kw_document_links (
 id uuid primary key default gen_random_uuid(), document_id uuid not null references public.kw_documents(id),
 token_hash text not null unique, expires_at timestamptz not null, revoked_at timestamptz,
 otp_hash text, otp_expires timestamptz, otp_attempts integer not null default 0, otp_sent_at timestamptz,
 otp_count integer not null default 0, verified_at timestamptz, verification_hash text,
 created_at timestamptz not null default now()
);
create index kw_document_links_document on public.kw_document_links(document_id);
create table public.kw_document_events (
 id bigint generated always as identity primary key, document_id uuid not null references public.kw_documents(id),
 kind text not null, actor text not null, evidence jsonb not null default '{}', created_at timestamptz not null default clock_timestamp(),
 previous_hash text not null, hash text not null
);
create index kw_document_events_document on public.kw_document_events(document_id,id);
create table public.kw_document_mail (
 id uuid primary key default gen_random_uuid(), document_id uuid references public.kw_documents(id),
 kind text not null, recipient text not null, payload jsonb not null,
 state text not null default 'pending' check(state in ('pending','dispatching','sent','failed','unknown','skipped')),
 ticket uuid not null default gen_random_uuid(), created_at timestamptz not null default now(),
 due_at timestamptz not null default now(), sent_at timestamptz, error_code text
);
create index kw_document_mail_due on public.kw_document_mail(state,due_at);
create table public.kw_document_settings (
 workspace_id uuid primary key references public.kw_workspaces(id), fields jsonb not null default '{}'
);
alter table public.kw_documents enable row level security;
alter table public.kw_document_links enable row level security;
alter table public.kw_document_events enable row level security;
alter table public.kw_document_mail enable row level security;
alter table public.kw_document_settings enable row level security;
revoke all on public.kw_documents,public.kw_document_links,public.kw_document_events,public.kw_document_mail,public.kw_document_settings from anon,authenticated;
grant all on public.kw_documents,public.kw_document_links,public.kw_document_events,public.kw_document_mail,public.kw_document_settings to service_role;
grant usage,select on sequence public.kw_document_events_id_seq to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('documents','documents',false,20971520,array['application/pdf']) on conflict(id) do nothing;

create function kw_private.document_immutable() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='kw_document_events' then raise exception 'Immutable evidence'; end if;
 if tg_op='DELETE' then raise exception 'Document retention enabled'; end if;
 if old.state='signed' then raise exception 'Signed document is immutable'; end if;
 if (old.original_path is not null or old.state<>'draft') and
 (old.fields,old.blocks,old.original_path,old.original_hash,old.client_id,old.title,old.template_key,old.template_version,old.workspace_id)
 is distinct from (new.fields,new.blocks,new.original_path,new.original_hash,new.client_id,new.title,new.template_key,new.template_version,new.workspace_id)
 then raise exception 'Create a new document version'; end if;
 if jsonb_array_length(new.signatures)<jsonb_array_length(old.signatures) or not new.signatures @> old.signatures then raise exception 'Immutable signatures'; end if;
 return new;
end $$;
create trigger kw_document_immutable before update or delete on public.kw_documents for each row execute function kw_private.document_immutable();
create trigger kw_document_evidence_immutable before update or delete on public.kw_document_events for each row execute function kw_private.document_immutable();

create function kw_private.document_event(p_id uuid,p_kind text,p_actor text,p_evidence jsonb default '{}') returns void
 language plpgsql set search_path='' as $$
declare previous text; stamp timestamptz:=clock_timestamp();
begin
 perform 1 from public.kw_documents where id=p_id for update;
 select hash into previous from public.kw_document_events where document_id=p_id order by id desc limit 1;
 previous:=coalesce(previous,repeat('0',64));
 insert into public.kw_document_events(document_id,kind,actor,evidence,created_at,previous_hash,hash)
 values(p_id,p_kind,p_actor,p_evidence,stamp,previous,
 encode(extensions.digest(convert_to(previous||p_id::text||p_kind||p_actor||p_evidence::text||stamp::text,'UTF8'),'sha256'),'hex'));
end $$;
revoke all on function kw_private.document_event(uuid,text,text,jsonb) from public,anon,authenticated;

-- Narrow internal helper: no client role can invoke it or read auth tables.
create function kw_private.document_identity(p_user uuid,p_session uuid,p_workspace uuid) returns text
language plpgsql security definer set search_path='' as $$
declare email_address text;
begin
 if p_user is null or not exists(select 1 from auth.sessions where id=p_session and user_id=p_user) then raise exception 'Session expired'; end if;
 if not exists(select 1 from public.kw_workspace_members where workspace_id=p_workspace and user_id=p_user and role in ('owner','admin')) then raise exception 'Access denied'; end if;
 select email into email_address from auth.users where id=p_user;return email_address;
end $$;
revoke all on function kw_private.document_identity(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kw_private.document_identity(uuid,uuid,uuid) to service_role;
create function public.kw_document_authorize(p_user uuid,p_session uuid,p_workspace uuid) returns text
language sql security invoker set search_path='' as $$select kw_private.document_identity(p_user,p_session,p_workspace)$$;
revoke all on function public.kw_document_authorize(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.kw_document_authorize(uuid,uuid,uuid) to service_role;

-- All mutations are serialized on the document. Only the authenticated Edge handler can call this RPC.
create function public.kw_document_action(p_action text,p_id uuid default null,p_data jsonb default '{}',p_user uuid default null,p_session uuid default null)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare d public.kw_documents; l public.kw_document_links; w uuid; n uuid; role_name text; actor text; actor_email text; sig jsonb; out_data jsonb;
begin
 if p_user is not null then
  w:=(p_data->>'workspace_id')::uuid;
  if p_id is not null then select workspace_id into w from public.kw_documents where id=p_id; end if;
  actor_email:=kw_private.document_identity(p_user,p_session,w);
  actor:=p_user::text;
 else actor:='client'; end if;
 if p_action='create' then
  if p_user is null then raise exception 'Access denied'; end if;
  if not exists(select 1 from public.kw_clients where id=(p_data->>'client_id')::uuid and workspace_id=w and not archived) then raise exception 'Invalid client'; end if;
  if p_data->>'parent_id' is not null then
   select * into d from public.kw_documents where id=(p_data->>'parent_id')::uuid and workspace_id=w for update;
   if d.id is null then raise exception 'Invalid version'; end if;
   update public.kw_document_links set revoked_at=now() where document_id=d.id and revoked_at is null;
   if d.state<>'signed' and jsonb_array_length(d.signatures)<2 then update public.kw_documents set state='cancelled' where id=d.id; end if;
   perform kw_private.document_event(d.id,'superseded',actor,'{}');
  end if;
  insert into public.kw_documents(workspace_id,client_id,template_key,template_version,title,fields,blocks,parent_id,created_by)
  values(w,(p_data->>'client_id')::uuid,p_data->>'template_key',(p_data->>'template_version')::int,p_data->>'title',p_data->'fields',p_data->'blocks',(p_data->>'parent_id')::uuid,p_user) returning * into d;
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
  update public.kw_document_links set revoked_at=now() where document_id=d.id and revoked_at is null;
  update public.kw_document_mail set state='skipped',payload='{}',error_code='link_replaced' where document_id=d.id and kind in ('request','reminder','resend','otp') and state='pending';
  insert into public.kw_document_links(document_id,token_hash,expires_at) values(d.id,p_data->>'token_hash',now()+interval '30 days');
  update public.kw_documents set state=case when jsonb_array_length(signatures)>0 then 'partial' else 'pending' end,expires_at=now()+interval '30 days' where id=d.id returning * into d;
  perform kw_private.document_event(d.id,'link_created',actor,'{}'); return to_jsonb(d);
 elsif p_action='cancel' then
  if p_user is null or d.state='signed' or jsonb_array_length(d.signatures)=2 then raise exception 'Cannot cancel signed document'; end if;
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
  if d.state not in ('pending','partial') or d.original_hash is distinct from (p_data->>'accepted_hash') or (p_data->>'consent') is distinct from 'true' then raise exception 'Invalid acceptance'; end if;
  if exists(select 1 from jsonb_array_elements(d.signatures) s where s->>'role'=role_name) then raise exception 'Already signed'; end if;
  if p_user is null and (l.verified_at is null or l.verified_at<now()-interval '20 minutes' or l.verification_hash is distinct from p_data->>'verification_hash') then raise exception 'Email verification required'; end if;
  sig:=jsonb_build_object('role',role_name,'name',p_data->>'name','email',case when p_user is null then d.fields->>'cliente_email' else actor_email end,'method',case when p_user is null then 'email_otp' else 'workspace_session' end,'at',clock_timestamp(),'image',p_data->>'image','sha256',d.original_hash,'consent',true,'consent_text',p_data->>'consent_text','technical',p_data->'technical','user_id',p_user);
  update public.kw_documents set signatures=signatures||jsonb_build_array(sig),state='partial',revision=revision+1 where id=d.id returning * into d;
  if p_user is null then update public.kw_document_links set verification_hash=null where id=l.id; end if;
  perform kw_private.document_event(d.id,'signed_'||role_name,actor,sig-'image');
  insert into public.kw_document_mail(document_id,kind,recipient,payload) values(d.id,'confirmation',sig->>'email',jsonb_build_object('title',d.title));
  if jsonb_array_length(d.signatures)=2 then
   insert into public.kw_document_mail(document_id,kind,recipient,payload) values(d.id,'finalize','info@karmawebs.com','{}');
  end if;
  return to_jsonb(d);
 elsif p_action='finalize' then
  -- Called only by the service worker after both signatures; no new signer input.
  if d.state='signed' then return to_jsonb(d); end if;
  if jsonb_array_length(d.signatures)<>2 or d.state<>'partial' then raise exception 'Signatures incomplete'; end if;
  update public.kw_documents set state='signed',signed_path=p_data->>'path',signed_hash=p_data->>'hash',completed_at=now() where id=d.id returning * into d;
  update public.kw_document_links set otp_hash=null,verification_hash=null where document_id=d.id;
  perform kw_private.document_event(d.id,'completed','system',jsonb_build_object('sha256',d.signed_hash));
  insert into public.kw_document_mail(document_id,kind,recipient,payload)
  select d.id,'complete',email,jsonb_build_object('title',d.title) from (select distinct s->>'email' email from jsonb_array_elements(d.signatures) s) emails;
  return to_jsonb(d);
 end if;
 raise exception 'Unsupported action';
end $$;
revoke all on function public.kw_document_action(text,uuid,jsonb,uuid,uuid) from public,anon,authenticated;
grant execute on function public.kw_document_action(text,uuid,jsonb,uuid,uuid) to service_role;
-- Service role requires schema access for invoker helpers and live-session verification.
grant usage on schema kw_private to service_role;
grant execute on function kw_private.document_event(uuid,text,text,jsonb) to service_role;
-- A durable queue survives function timeouts. Never automatically repeat ambiguous SMTP.
select cron.schedule('kw-document-delivery','* * * * *',$job$
 update public.kw_document_mail set payload='{}' where kind='otp' and created_at<now()-interval '10 minutes' and payload<>'{}'::jsonb;
 update public.kw_document_mail set state=case when kind='finalize' then 'pending' else 'unknown' end,error_code='dispatch_interrupted' where state='dispatching' and due_at<now();
 select net.http_post(url:='https://wrkoskqfjuefgrwhymqu.supabase.co/functions/v1/documents',body:=jsonb_build_object('action','deliver','id',id,'ticket',ticket),timeout_milliseconds:=60000)
 from public.kw_document_mail where state='pending' and due_at<=now() order by due_at limit 20;
$job$);
commit;
