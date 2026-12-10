-- Restrict Social content at the portal boundary without changing the owner view.
create view public.kw_portal_social_visible with (security_invoker = true) as
select id, workspace_id, project_id, title, description, content_type, calendar_at, created_at,
       case when attempt_id is not null then attempt_id::text || ':' || coalesce(automatic_at::text,'') end as schedule_key
from public.kw_social_content_delivery
where publication_state in ('scheduled','publishing','published')
   or instagram_published_at is not null;
revoke all on public.kw_portal_social_visible from public, anon, authenticated;
grant select on public.kw_portal_social_visible to service_role;

CREATE OR REPLACE FUNCTION public.kw_portal_review(p_user uuid, p_session uuid, p_content uuid, p_revision bigint, p_event text, p_comment text, p_request uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.kw_portal_access; c public.kw_content_items; r public.kw_portal_reviews; task uuid;
begin
 select * into strict a from public.kw_portal_authorize(p_user,p_session);
 select * into strict c from public.kw_content_items where id=p_content and project_id=a.project_id for share;
 if not exists (select 1 from public.kw_portal_social_visible v where v.id=c.id and v.project_id=a.project_id) then raise exception 'Contenido no disponible'; end if;
 if p_event not in ('approved','changes') or p_event is null or length(p_comment)>4000 or (p_event='changes' and coalesce(trim(p_comment),'')='') then raise exception 'Invalid review';end if;
 insert into public.kw_portal_reviews(content_id) values(c.id) on conflict do nothing;
 select * into strict r from public.kw_portal_reviews where content_id=c.id for update;
 if exists(select 1 from public.kw_portal_history where id=p_request and content_id=c.id and actor=p_user) then return;end if;
 if r.revision<>p_revision then raise exception 'El contenido ha cambiado. Actualiza la vista previa.';end if;
 if r.status='approved' and p_event='approved' then return;end if;
 if p_event='changes' then
 insert into public.kw_tasks(workspace_id,project_id,app_key,title,description,metadata)
 values(c.workspace_id,c.project_id,'social','Cambios: '||c.title,p_comment,jsonb_build_object('content_id',c.id,'portal_request',p_request)) returning id into task;
 end if;
 update public.kw_portal_reviews set revision=revision+1,status=p_event where content_id=c.id;
 insert into public.kw_portal_history(id,project_id,content_id,actor,event,comment,revision,task_id)
 values(p_request,c.project_id,c.id,p_user,p_event,coalesce(p_comment,''),r.revision+1,task);
end $function$;

-- Keep the existing confirmed scheduling trigger and its event-key deduplication.
-- Other content events can still maintain review history, but no longer generate mail.
create or replace function kw_private.portal_enqueue(p_content uuid,p_kind text,p_key text)
returns void language sql security definer set search_path='' as $$
 insert into public.kw_portal_mail(user_id,content_id,project_id,kind,event_key)
 select a.user_id,c.id,c.project_id,p_kind,p_key
 from public.kw_content_items c
 join public.kw_portal_access a on a.project_id=c.project_id and a.active
 where c.id=p_content and p_kind='scheduled' and p_kind=any(a.preferences)
 on conflict do nothing;
$$;

-- Prevent already queued messages from using the old behavior.
update public.kw_portal_mail
set state='skipped',last_error_code='social_schedule_only'
where kind<>'scheduled' and state in ('pending','sending');
