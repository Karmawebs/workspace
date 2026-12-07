SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
DO $$
DECLARE w uuid:='20000000-0000-0000-0000-000000000001'; p uuid:='10000000-0000-0000-0000-000000000001';
 m date:='2027-01-01'; got jsonb; fixture jsonb:='[{"id":"40000000-0000-0000-0000-000000000001","title":"Tortilla","format":"reel","date":"2027-01-14","slot":0,"done":["capture"]}]';
BEGIN
 IF public.kw_get_social_monthly_plan(w,p,m)->>'canEdit' <> 'true' THEN RAISE EXCEPTION 'owner must edit'; END IF;
 got:=public.kw_save_social_monthly_plan(w,p,m,0,12,fixture);
 IF got->>'version'<>'1' OR got->'pieces'<>fixture THEN RAISE EXCEPTION 'create mismatch'; END IF;
 BEGIN PERFORM public.kw_save_social_monthly_plan(w,p,m,0,12,'[]'); RAISE EXCEPTION 'stale create accepted'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 BEGIN PERFORM public.kw_save_social_monthly_plan(w,p,m,1,12,fixture||fixture); RAISE EXCEPTION 'duplicate slots accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.kw_save_social_monthly_plan(w,p,m,1,12,jsonb_set(fixture,'{0,date}','"2027-02-01"')); RAISE EXCEPTION 'out-of-month date accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.kw_get_social_monthly_plan(w,'10000000-0000-0000-0000-000000000003',m); RAISE EXCEPTION 'work project accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM * FROM public.kw_social_monthly_plans; RAISE EXCEPTION 'direct table read accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF public.kw_save_social_monthly_plan(w,p,m,1,12,jsonb_set(fixture,'{0,slot}','3'))->>'version'<>'2' THEN RAISE EXCEPTION 'edit failed'; END IF;
 IF public.kw_get_social_monthly_plan(w,'10000000-0000-0000-0000-000000000002',m)->>'version'<>'0' THEN RAISE EXCEPTION 'different project leaked plan'; END IF;
 IF public.kw_get_social_monthly_plan(w,p,'2027-02-01')->>'version'<>'0' THEN RAISE EXCEPTION 'different month leaked plan'; END IF;
 BEGIN PERFORM public.kw_get_social_monthly_plan('20000000-0000-0000-0000-000000000002',p,m); RAISE EXCEPTION 'incorrect workspace accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
 BEGIN PERFORM public.kw_get_social_monthly_plan(w,p,m); RAISE EXCEPTION 'ordinary project member unexpectedly reads'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',true);
 BEGIN PERFORM public.kw_save_social_monthly_plan(w,p,m,2,12,'[]'); RAISE EXCEPTION 'viewer write accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM public.kw_get_social_monthly_plan('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','2027-01-01');
 RAISE EXCEPTION 'anonymous access accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
