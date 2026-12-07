-- Use only the isolated database. Both fixture files and the migration run in one rolled-back transaction.
BEGIN;
DO $$ BEGIN
 IF to_regclass('public.kw_projects') IS NOT NULL THEN RAISE EXCEPTION 'Use an empty local fixture database'; END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS kw_private;
CREATE TABLE public.kw_projects(id uuid PRIMARY KEY, workspace_id uuid, app_key text, archived boolean);
CREATE TABLE public.kw_workspace_members(workspace_id uuid, user_id uuid, role text, PRIMARY KEY(workspace_id,user_id));
CREATE TABLE public.kw_project_members(project_id uuid, user_id uuid, role text, PRIMARY KEY(project_id,user_id));
INSERT INTO public.kw_projects VALUES
 ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','social',false),
 ('10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','social',false),
 ('10000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001','work',false);
INSERT INTO public.kw_workspace_members VALUES
 ('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','owner'),
 ('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000002','member'),
 ('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000003','viewer');
INSERT INTO public.kw_project_members VALUES
 ('10000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000002','member'),
 ('10000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000003','viewer');
