-- "Lost" project stage: the client decided not to work with us.
--
-- 1. Allows stage = 'lost' (adds it to the check from migration 055).
-- 2. project_lost_reasons — why it was lost (one row per project): a reason
--    and an optional note. Admin only: clients can read their own project row,
--    so the reason is kept out of it.
--
-- Safe to re-run.

ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_stage_check;
ALTER TABLE public.projects
  ADD CONSTRAINT projects_stage_check CHECK (stage IN ('potential', 'active', 'on-hold', 'completed', 'lost'));

CREATE TABLE IF NOT EXISTS public.project_lost_reasons (
  project_id UUID        PRIMARY KEY REFERENCES public.projects(id) ON DELETE CASCADE,
  reason     TEXT        NOT NULL CHECK (reason IN ('other-contractor', 'price', 'timing', 'not-doing', 'other')),
  note       TEXT        NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  lost_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID        DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.project_lost_reasons ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "project_lost_reasons: admin all" ON public.project_lost_reasons;
CREATE POLICY "project_lost_reasons: admin all"
  ON public.project_lost_reasons FOR ALL TO authenticated
  USING (get_user_role() = 'admin')
  WITH CHECK (get_user_role() = 'admin');

REVOKE ALL ON public.project_lost_reasons FROM anon;

NOTIFY pgrst, 'reload schema';
