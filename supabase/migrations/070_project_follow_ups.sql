-- Follow-ups for paused and unanswered projects (Dashboard → "Follow up").
--
-- 1. projects.stage_changed_at — when the project last changed stage, set
--    automatically. Existing projects start from their creation date (the
--    real date is unknown), so older On Hold / Potential projects may show as
--    due right away; mark them "Followed up" to restart the clock.
-- 2. project_follow_ups — a log of each follow-up: when, a short note, and the
--    next follow-up date. Admin only: clients never see it.

ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS stage_changed_at TIMESTAMPTZ;
UPDATE public.projects SET stage_changed_at = created_at WHERE stage_changed_at IS NULL;
ALTER TABLE public.projects ALTER COLUMN stage_changed_at SET DEFAULT now();

CREATE OR REPLACE FUNCTION public.set_stage_changed_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.stage_changed_at := coalesce(NEW.stage_changed_at, now());
  ELSIF NEW.stage IS DISTINCT FROM OLD.stage THEN
    NEW.stage_changed_at := now();
  ELSE
    NEW.stage_changed_at := OLD.stage_changed_at;   -- only a stage change moves it
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS projects_stage_changed_at ON public.projects;
CREATE TRIGGER projects_stage_changed_at
  BEFORE INSERT OR UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_stage_changed_at();

CREATE TABLE IF NOT EXISTS public.project_follow_ups (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id        UUID        NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  followed_up_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  note              TEXT        NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  next_follow_up_on DATE,
  created_by        UUID        DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS project_follow_ups_project_idx ON public.project_follow_ups (project_id, followed_up_at DESC);

ALTER TABLE public.project_follow_ups ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "project_follow_ups: admin all" ON public.project_follow_ups;
CREATE POLICY "project_follow_ups: admin all"
  ON public.project_follow_ups FOR ALL TO authenticated
  USING (get_user_role() = 'admin')
  WITH CHECK (get_user_role() = 'admin');

REVOKE ALL ON public.project_follow_ups FROM anon;

NOTIFY pgrst, 'reload schema';
