-- Operational rollback: preserve every document, signature, original and evidence.
-- First roll the frontend back to the recorded pre-release Git commit.
-- Stop new deliveries without deleting accepted signatures or pending recovery jobs.
select cron.unschedule('kw-document-delivery');
revoke execute on function public.kw_document_action(text,uuid,jsonb,uuid,uuid) from service_role;
revoke execute on function public.kw_document_authorize(uuid,uuid,uuid) from service_role;
-- Disable/remove only the documents Edge Function in Supabase.
-- Never drop the tables or bucket after signatures exist.
-- Re-enable grants and the cron definition from the migration to resume safely.
